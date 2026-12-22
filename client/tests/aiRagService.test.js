import test from 'node:test'
import assert from 'node:assert/strict'
import { createAiRagClient, normalizeRagInsight } from '../src/services/aiRagClient.js'

test('normalizeRagInsight validates and normalizes GraphRAG payload', () => {
  assert.equal(normalizeRagInsight(null), null)
  assert.equal(normalizeRagInsight({ scores: {} }), null)

  const parsed = normalizeRagInsight({
    candidate_id: 'user-2',
    candidate_name: 'Trần Thị Hoa',
    scores: {
      hybrid_score: 92.4,
      bio_similarity: 87,
      graph_affinity: 95,
      trust_score: 94,
      trust_badge: 'Rất đáng tin cậy',
      safety_verified: true,
    },
    graph_facts: {
      from_neo4j: true,
      shared_interests: ['Cà phê', 'Nhiếp ảnh'],
    },
    summary: '  Hai bạn rất hợp nhau từ đồ thị Neo4j.  ',
    highlights: ['Cùng thích Cà phê', 'Độ tin cậy 94/100'],
    icebreakers: ['Chào Hoa!'],
    generator: 'gemini_graph_rag',
  })

  assert.equal(parsed.hybridScore, 92)
  assert.equal(parsed.trustScore, 94)
  assert.equal(parsed.fromNeo4j, true)
  assert.deepEqual(parsed.sharedInterests, ['Cà phê', 'Nhiếp ảnh'])
  assert.equal(parsed.summary, 'Hai bạn rất hợp nhau từ đồ thị Neo4j.')
})

test('createAiRagClient caches insights and icebreakers per targetUserId', async () => {
  let calls = 0
  const client = createAiRagClient({
    request: async path => {
      calls += 1
      if (path.includes('/insight/')) {
        return {
          data: {
            candidate_id: 'u-hoa',
            candidate_name: 'Hoa',
            scores: { hybrid_score: 89, trust_score: 91 },
            summary: 'Tương hợp cao',
            highlights: ['Cùng ở TP.HCM'],
            icebreakers: ['Xin chào!'],
          },
        }
      }
      return {
        data: {
          candidate_id: 'u-hoa',
          candidate_name: 'Hoa',
          scores: { trust_score: 91, hybrid_score: 89 },
          shared_interests: ['Cà phê'],
          icebreakers: ['Câu 1', 'Câu 2', 'Câu 3'],
        },
      }
    },
  })

  client.clearCache()
  const first = await client.getInsight('u-hoa')
  const second = await client.getInsight('u-hoa')
  assert.equal(first.hybridScore, 89)
  assert.equal(second.hybridScore, 89)
  assert.equal(calls, 1)

  const ib1 = await client.getIcebreakers('u-hoa')
  const ib2 = await client.getIcebreakers('u-hoa')
  assert.equal(ib1.icebreakers.length, 3)
  assert.equal(ib2.trustScore, 91)
  assert.equal(calls, 2)
})
