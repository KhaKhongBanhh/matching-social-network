const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const AiGraphRagService = require('../modules/ai_data/services/aiGraphRag.service');

test('AiGraphRagService returns structured insight & icebreakers from AI Hub', async () => {
  const mockHub = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (req.url === '/rag/insight') {
        const parsed = JSON.parse(body);
        res.end(JSON.stringify({
          viewer_id: parsed.viewer_id,
          candidate_id: parsed.candidate_id,
          candidate_name: 'Trần Thị Hoa',
          scores: {
            hybrid_score: 91,
            bio_similarity: 88,
            graph_affinity: 93,
            trust_score: 95,
            trust_badge: 'Rất đáng tin cậy',
            safety_verified: true,
          },
          graph_facts: {
            shared_interests: ['Cà phê', 'Nhiếp ảnh'],
            mutual_friends: ['Lê Hoàng Anh'],
            mutual_friends_count: 1,
            same_city: 'TP.HCM',
            from_neo4j: true,
          },
          summary: 'Hai bạn cùng ở TP.HCM, cùng mê Cà phê & Nhiếp ảnh và có độ tin cậy AI 95/100.',
          highlights: ['Cùng yêu thích Cà phê, Nhiếp ảnh', 'Cùng ở TP.HCM'],
          icebreakers: ['Câu 1', 'Câu 2', 'Câu 3'],
          generator: 'gemini_graph_rag',
        }));
      } else if (req.url === '/rag/icebreakers') {
        res.end(JSON.stringify({
          viewer_id: 'u1',
          candidate_id: 'u2',
          candidate_name: 'Trần Thị Hoa',
          scores: { trust_score: 95, hybrid_score: 91, trust_badge: 'Rất đáng tin cậy' },
          summary: 'Rất hợp nhau',
          shared_interests: ['Cà phê'],
          icebreakers: ['Gợi ý 1', 'Gợi ý 2', 'Gợi ý 3'],
          generator: 'gemini_graph_rag',
        }));
      } else {
        res.end(JSON.stringify({ status: 'UP' }));
      }
    });
  });

  await new Promise(resolve => mockHub.listen(0, '127.0.0.1', resolve));
  const port = mockHub.address().port;
  const oldUrl = process.env.AI_SERVICE_URL;
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${port}`;
  // Tránh query DB thật trong unit test độc lập
  const origLoad = AiGraphRagService.loadPairMetadata;
  AiGraphRagService.loadPairMetadata = async (v, c) => ({
    viewer_id: v,
    candidate_id: c,
    candidate_name: 'Trần Thị Hoa',
    shared_interests: ['Cà phê'],
  });

  try {
    const insight = await AiGraphRagService.getPairInsight('u1', 'u2');
    assert.equal(insight.scores.hybrid_score, 91);
    assert.equal(insight.scores.trust_score, 95);
    assert.equal(insight.graph_facts.from_neo4j, true);
    assert.equal(insight.icebreakers.length, 3);

    const ib = await AiGraphRagService.getIcebreakers('u1', 'u2');
    assert.equal(ib.icebreakers.length, 3);
    assert.equal(ib.scores.trust_score, 95);
  } finally {
    AiGraphRagService.loadPairMetadata = origLoad;
    process.env.AI_SERVICE_URL = oldUrl;
    await new Promise(resolve => mockHub.close(resolve));
  }
});

test('AiGraphRagService gracefully builds Vietnamese fallback when AI Hub is offline', async () => {
  const oldUrl = process.env.AI_SERVICE_URL;
  process.env.AI_SERVICE_URL = 'http://127.0.0.1:59998';
  const origLoad = AiGraphRagService.loadPairMetadata;
  AiGraphRagService.loadPairMetadata = async (v, c) => ({
    viewer_id: v,
    candidate_id: c,
    candidate_name: 'Phạm Thị Mai',
    shared_interests: ['Du lịch', 'Đọc sách'],
    viewer_city: 'Đà Nẵng',
    candidate_city: 'Đà Nẵng',
    trust_score: 90,
  });

  try {
    const insight = await AiGraphRagService.getPairInsight('u1', 'u3');
    assert.equal(insight.generator, 'backend_fallback_vi');
    assert.ok(insight.scores.hybrid_score >= 75);
    assert.equal(insight.scores.trust_score, 90);
    assert.equal(insight.icebreakers.length, 3);
  } finally {
    AiGraphRagService.loadPairMetadata = origLoad;
    process.env.AI_SERVICE_URL = oldUrl;
  }
});
