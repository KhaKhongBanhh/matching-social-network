const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const AiModerationService = require('../modules/conversation/services/aiModeration.service');

test('AiModerationService handles empty or blank text gracefully as SAFE', async () => {
  for (const empty of ['', '   ', null, undefined]) {
    const res = await AiModerationService.moderateContent(empty);
    assert.equal(res.moderation_status, 'SAFE');
    assert.equal(res.moderation_label, 'LABEL_0');
    assert.equal(res.is_flagged, false);
    assert.equal(res.is_hate, false);
    assert.equal(res.action, 'ALLOW');
  }
});

test('AiModerationService parses AI HTTP responses and maps statuses correctly', async () => {
  // Mock AI server
  const mockServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const parsed = JSON.parse(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (parsed.content.includes('giết')) {
        res.end(JSON.stringify({
          label: 'LABEL_2',
          category: 'HATE',
          is_flagged: true,
          is_hate: true,
          is_toxic: true,
          score: 0.95,
          action: 'MASK',
          warning: 'Nội dung thù ghét hoặc đe dọa',
        }));
      } else if (parsed.content.includes('vl')) {
        res.end(JSON.stringify({
          label: 'LABEL_1',
          category: 'OFFENSIVE',
          is_flagged: true,
          is_hate: false,
          is_toxic: true,
          score: 0.88,
          action: 'WARN',
          warning: 'Từ ngữ xúc phạm hoặc độc hại',
        }));
      } else {
        res.end(JSON.stringify({
          label: 'LABEL_0',
          category: 'CLEAN',
          is_flagged: false,
          is_hate: false,
          is_toxic: false,
          score: 0.99,
          action: 'ALLOW',
          warning: null,
        }));
      }
    });
  });

  await new Promise(resolve => mockServer.listen(0, 'localhost', resolve));
  const port = mockServer.address().port;
  const oldUrl = process.env.AI_SERVICE_URL;
  process.env.AI_SERVICE_URL = `http://localhost:${port}`;

  try {
    // 1. Clean message
    const cleanRes = await AiModerationService.moderateContent('Xin chào bạn nhé');
    assert.equal(cleanRes.moderation_status, 'SAFE');
    assert.equal(cleanRes.moderation_label, 'LABEL_0');
    assert.equal(cleanRes.is_flagged, false);
    assert.equal(cleanRes.is_hate, false);

    // 2. Toxic/Offensive message
    const toxicRes = await AiModerationService.moderateContent('Chán vl');
    assert.equal(toxicRes.moderation_status, 'FLAGGED');
    assert.equal(toxicRes.moderation_label, 'LABEL_1');
    assert.equal(toxicRes.is_flagged, true);
    assert.equal(toxicRes.is_hate, false);
    assert.equal(toxicRes.is_toxic, true);

    // 3. Hate speech / Threat message
    const hateRes = await AiModerationService.moderateContent('Tao sẽ giết mày');
    assert.equal(hateRes.moderation_status, 'BLOCKED');
    assert.equal(hateRes.moderation_label, 'LABEL_2');
    assert.equal(hateRes.is_flagged, true);
    assert.equal(hateRes.is_hate, true);
    assert.equal(hateRes.action, 'MASK');
  } finally {
    process.env.AI_SERVICE_URL = oldUrl;
    await new Promise(resolve => mockServer.close(resolve));
  }
});

test('AiModerationService safely falls back to SAFE if AI service is offline', async () => {
  const oldUrl = process.env.AI_SERVICE_URL;
  // Point to a non-existent port to test error handling
  process.env.AI_SERVICE_URL = 'http://127.0.0.1:59999';

  try {
    const res = await AiModerationService.moderateContent('Tin nhắn thử nghiệm khi offline');
    assert.equal(res.moderation_status, 'SAFE');
    assert.equal(res.moderation_label, 'LABEL_0');
    assert.equal(res.is_flagged, false);
  } finally {
    process.env.AI_SERVICE_URL = oldUrl;
  }
});
