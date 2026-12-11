const CACHE_TTL_MS = 60_000
const insightCache = new Map()
const icebreakerCache = new Map()

function readCache(store, key) {
  const hit = store.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    store.delete(key)
    return null
  }
  return hit.data
}

export function normalizeRagInsight(raw) {
  if (!raw || typeof raw !== 'object') return null
  const scores = raw.scores || {}
  const hybrid = Number.isFinite(scores.hybrid_score) ? Math.round(scores.hybrid_score) : null
  const trust = Number.isFinite(scores.trust_score) ? Math.round(scores.trust_score) : null
  if (hybrid === null || trust === null || typeof raw.summary !== 'string' || !raw.summary.trim()) {
    return null
  }
  return {
    candidateId: raw.candidate_id || '',
    candidateName: raw.candidate_name || 'Thành viên',
    hybridScore: Math.max(0, Math.min(100, hybrid)),
    bioSimilarity: Number.isFinite(scores.bio_similarity) ? Math.round(scores.bio_similarity) : null,
    graphAffinity: Number.isFinite(scores.graph_affinity) ? Math.round(scores.graph_affinity) : null,
    trustScore: Math.max(0, Math.min(100, trust)),
    trustBadge: typeof scores.trust_badge === 'string' ? scores.trust_badge : 'Giao tiếp tích cực',
    safetyVerified: scores.safety_verified !== false,
    fromNeo4j: Boolean(raw.graph_facts?.from_neo4j),
    sharedInterests: Array.isArray(raw.graph_facts?.shared_interests)
      ? raw.graph_facts.shared_interests.filter(x => typeof x === 'string')
      : [],
    summary: raw.summary.trim(),
    highlights: Array.isArray(raw.highlights)
      ? raw.highlights.filter(x => typeof x === 'string' && x.trim())
      : [],
    icebreakers: Array.isArray(raw.icebreakers)
      ? raw.icebreakers.filter(x => typeof x === 'string' && x.trim())
      : [],
    generator: raw.generator || 'graph_rag',
  }
}

export function createAiRagClient({ request } = {}) {
  return {
    async getInsight(targetUserId, signal) {
      if (!targetUserId || typeof targetUserId !== 'string') return null
      const cached = readCache(insightCache, targetUserId)
      if (cached) return cached
      const res = await request('/v1/ai/rag/insight/' + encodeURIComponent(targetUserId), {
        auth: true,
        signal,
      })
      const parsed = normalizeRagInsight(res?.data)
      if (parsed) insightCache.set(targetUserId, { at: Date.now(), data: parsed })
      return parsed
    },

    async getIcebreakers(targetUserId, signal) {
      if (!targetUserId || typeof targetUserId !== 'string') return null
      const cached = readCache(icebreakerCache, targetUserId)
      if (cached) return cached
      const res = await request('/v1/ai/rag/icebreakers/' + encodeURIComponent(targetUserId), {
        auth: true,
        signal,
      })
      const raw = res?.data
      if (!raw || !Array.isArray(raw.icebreakers) || raw.icebreakers.length === 0) return null
      const parsed = {
        candidateId: raw.candidate_id || targetUserId,
        candidateName: raw.candidate_name || 'Thành viên',
        trustScore: Number.isFinite(raw.scores?.trust_score) ? Math.round(raw.scores.trust_score) : 88,
        hybridScore: Number.isFinite(raw.scores?.hybrid_score) ? Math.round(raw.scores.hybrid_score) : 85,
        trustBadge: raw.scores?.trust_badge || 'Giao tiếp tích cực',
        summary: typeof raw.summary === 'string' ? raw.summary : '',
        sharedInterests: Array.isArray(raw.shared_interests) ? raw.shared_interests : [],
        icebreakers: raw.icebreakers.filter(x => typeof x === 'string' && x.trim()).slice(0, 3),
      }
      icebreakerCache.set(targetUserId, { at: Date.now(), data: parsed })
      return parsed
    },

    clearCache() {
      insightCache.clear()
      icebreakerCache.clear()
    },
  }
}
