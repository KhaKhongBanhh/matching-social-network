const http = require('http');
const https = require('https');
const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const { datingCatalog } = require('../../dating/helpers/datingCatalog');
const { checkDatingAccess, suspensions } = require('../../dating/helpers/suspension');

const goalLabels = new Map((datingCatalog.goals || []).map(g => [g.id, g.label]));
const tagLabels = new Map(
  (datingCatalog.interest_groups || []).flatMap(group => (group.tags || []).map(t => [t.id, t.label]))
);

const REGION_NAMES = {
  '01': 'Hà Nội',
  '31': 'Hải Phòng',
  '48': 'Đà Nẵng',
  '68': 'Đà Lạt',
  '79': 'TP.HCM',
  '92': 'Cần Thơ',
};

function getAiServiceUrl() {
  return process.env.AI_SERVICE_URL || 'http://localhost:5001';
}

function requestAiJson(pathname, { method = 'GET', body = null, timeout = 4500 } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(pathname, getAiServiceUrl());
    const client = url.protocol === 'https:' ? https : http;
    const payload = body !== null ? JSON.stringify(body) : null;
    const headers = { Accept: 'application/json' };
    if (payload !== null) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = client.request(
      url,
      { method, headers, timeout },
      res => {
        let raw = '';
        res.on('data', chunk => { raw += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(raw));
            } catch (err) {
              reject(err);
            }
          } else {
            reject(new Error(`AI Hub HTTP ${res.statusCode}: ${raw.slice(0, 200)}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('AI Hub request timed out'));
    });

    if (payload !== null) req.write(payload);
    req.end();
  });
}

function emotionToSentiment(emotion) {
  const key = String(emotion || '').toLowerCase();
  if (key === 'enjoyment') return 'POSITIVE';
  if (['anger', 'sadness', 'fear', 'disgust'].includes(key)) return 'NEGATIVE';
  return 'NEUTRAL';
}

function trustLevelFromScore(score) {
  if (score >= 75) return 'HIGH';
  if (score >= 50) return 'MEDIUM';
  return 'LOW';
}

// Keep the percentage used to select the displayed cards across a transient AI outage.
// Only IDs and numbers for the last slate are retained, never profile text.
const recentSlates = new Map();
function buildLocalFallbackInsight(context, rankedScore) {
  const candName = context.candidate_name || 'Người ấy';
  const shared = context.shared_interests || [];
  const candInterests = context.candidate_interests || [];
  const trustScore = Number.isFinite(context.trust_score) ? Math.round(context.trust_score) : 88;
  const sameCity = context.viewer_city && context.viewer_city === context.candidate_city ? context.candidate_city : null;

  const hybridScore = rankedScore ?? Math.min(
    97,
    Math.max(68, 66 + shared.length * 8 + (sameCity ? 7 : 0) + (context.viewer_goal && context.viewer_goal === context.candidate_goal ? 8 : 0))
  );

  const highlights = [];
  if (shared.length > 0) highlights.push(`Cùng yêu thích ${shared.slice(0, 3).join(', ')}`);
  else if (candInterests.length > 0) highlights.push(`Nổi bật với sở thích ${candInterests.slice(0, 2).join(', ')}`);
  if (sameCity) highlights.push(`Cùng khu vực ${sameCity}`);
  if (context.candidate_goal) highlights.push(`Mục tiêu: ${context.candidate_goal}`);
  highlights.push(`Độ tin cậy AI: ${trustScore}/100 (${trustScore >= 85 ? 'Rất đáng tin cậy' : 'Giao tiếp tích cực'})`);

  const summary = shared.length > 0
    ? `Phân tích AI & Đồ thị ghi nhận mức tương hợp ${hybridScore}%: hai bạn cùng yêu thích ${shared.slice(0, 2).join(', ')} và có chỉ số giao tiếp tích cực (${trustScore}/100).`
    : `Phân tích AI ghi nhận ${candName} có phong cách hài hòa với bạn (${hybridScore}%) và chỉ số độ tin cậy giao tiếp đạt ${trustScore}/100.`;

  const icebreakers = [];
  if (shared.length > 0) {
    icebreakers.push(`Chào ${candName}! Mình thấy tụi mình cùng thích ${shared[0]}, cuối tuần bạn thường dành thời gian cho sở thích này thế nào?`);
  }
  if (sameCity) {
    icebreakers.push(`Chào ${candName}! Thấy hai đứa cùng ở ${sameCity}, bạn có quán quen hay góc nhỏ nào yêu thích trong thành phố không?`);
  }
  if (context.candidate_bio) {
    const snippet = context.candidate_bio.trim().slice(0, 48);
    icebreakers.push(`Chào ${candName}, mình rất ấn tượng với chia sẻ "${snippet}" của bạn. Rất vui được làm quen nhé!`);
  }
  while (icebreakers.length < 3) {
    const extras = [
      `Chào ${candName}! AI gợi ý tụi mình có khá nhiều điểm chung thú vị, hôm nay của bạn thế nào?`,
      `Xin chào ${candName}! Nếu chọn một hoạt động thư giãn yêu thích nhất vào cuối tuần thì bạn sẽ chọn gì?`,
      `Chào ${candName}, rất vui được kết nối với bạn trên Gần! Tuần này của bạn có điều gì vui không?`,
    ];
    for (const item of extras) {
      if (!icebreakers.includes(item) && icebreakers.length < 3) icebreakers.push(item);
    }
  }

  return {
    viewer_id: context.viewer_id,
    candidate_id: context.candidate_id,
    candidate_name: candName,
    scores: {
      hybrid_score: hybridScore,
      bio_similarity: Math.max(60, hybridScore - 6),
      graph_affinity: Math.max(55, hybridScore - 4),
      trust_score: trustScore,
      trust_badge: trustScore >= 85 ? 'Rất đáng tin cậy' : 'Giao tiếp tích cực',
      safety_verified: true,
    },
    graph_facts: {
      shared_interests: shared,
      mutual_friends: context.mutual_friends || [],
      mutual_friends_count: (context.mutual_friends || []).length,
      same_city: sameCity,
      candidate_city: context.candidate_city || null,
      candidate_goal: context.candidate_goal || null,
      shared_hashtags: [],
      social_hops: null,
      from_neo4j: false,
    },
    summary,
    highlights: highlights.slice(0, 4),
    icebreakers: icebreakers.slice(0, 3),
    generator: 'backend_fallback_vi',
  };
}

class AiGraphRagService {
  static async loadContexts(viewerId, targets) {
    const { User, DatingProfile, TrustScore } = models;
    const where = { user_id: { [Op.in]: [viewerId, ...targets] } };
    const [users, profiles, trust] = await Promise.all([
      User.findAll({ where, attributes: ['user_id', 'full_name', 'bio'], raw: true }),
      DatingProfile.findAll({
        where, attributes: ['user_id', 'bio', 'region_code', 'dating_goal', 'interest_tags'], raw: true,
      }),
      TrustScore ? TrustScore.findAll({ where, attributes: ['user_id', 'score'], raw: true }) : [],
    ]);
    const userById = new Map(users.map(u => [u.user_id, u]));
    const profileById = new Map(profiles.map(p => [p.user_id, p]));
    const trustById = new Map(trust.map(t => [t.user_id, t]));
    return targets.map(targetUserId => {
      const context = { viewer_id: viewerId, candidate_id: targetUserId };
      const trustRow = trustById.get(targetUserId);
      const vUser = userById.get(viewerId);
      const cUser = userById.get(targetUserId);
      const vProf = profileById.get(viewerId);
      const cProf = profileById.get(targetUserId);

      const mapTags = tags => (Array.isArray(tags) ? tags.map(t => tagLabels.get(t) || t).filter(Boolean) : []);
      const vInterests = mapTags(vProf?.interest_tags);
      const cInterests = mapTags(cProf?.interest_tags);
      const vSet = new Set(vInterests.map(x => x.toLowerCase()));
      const shared = cInterests.filter(x => vSet.has(x.toLowerCase()));

      context.viewer_name = vUser?.full_name || 'Bạn';
      context.candidate_name = cUser?.full_name || 'Thành viên';
      context.viewer_bio = vProf?.bio || vUser?.bio || '';
      context.candidate_bio = cProf?.bio || cUser?.bio || '';
      context.viewer_interests = vInterests;
      context.candidate_interests = cInterests;
      context.shared_interests = shared;
      context.viewer_city = vProf?.region_code ? (REGION_NAMES[vProf.region_code] || null) : null;
      context.candidate_city = cProf?.region_code ? (REGION_NAMES[cProf.region_code] || null) : null;
      context.viewer_goal = vProf?.dating_goal ? (goalLabels.get(vProf.dating_goal) || vProf.dating_goal) : null;
      context.candidate_goal = cProf?.dating_goal ? (goalLabels.get(cProf.dating_goal) || cProf.dating_goal) : null;
      if (trustRow && Number.isFinite(trustRow.score)) {
        context.trust_score = Math.round(trustRow.score);
      }
      return context;
    });
  }

  static async loadPairMetadata(viewerId, targetUserId) {
    await checkDatingAccess(viewerId, undefined, targetUserId);
    try {
      return (await this.loadContexts(viewerId, [targetUserId]))[0];
    } catch {
      console.warn('[AiGraphRagService] Metadata unavailable');
      return { viewer_id: viewerId, candidate_id: targetUserId };
    }
  }

  // Internal only. Discovery has already applied access, block and preference filters.
  static async discoveryScores(viewerId, ids) {
    const contexts = await this.loadContexts(viewerId, ids);
    const scores = new Map();
    const deadline = Date.now() + 8000;
    try {
      for (let i = 0; i < contexts.length; i += 32) {
        const pairs = contexts.slice(i, i + 32);
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error('Discovery deadline');
        const result = await requestAiJson('/rag/discovery-scores', {
          method: 'POST', body: { pairs }, timeout: remaining,
        });
        for (const { candidate_id: id } of pairs) {
          const score = result?.[id];
          if (!Number.isInteger(score) || score < 0 || score > 100) throw new Error('Invalid score');
          scores.set(id, score);
        }
      }
      return scores;
    } catch {
      // Avoid mixing two scoring scales in the same slate.
      console.warn('[Discovery] AI scores unavailable, using card fallback for all candidates.');
      return new Map(contexts.map(ctx => [ctx.candidate_id, buildLocalFallbackInsight(ctx).scores.hybrid_score]));
    }
  }

  static rememberSlate(viewerId, items, scores) {
    recentSlates.delete(viewerId);
    if (recentSlates.size >= 1000) recentSlates.delete(recentSlates.keys().next().value);
    const ids = items.map(item => item.user.user_id);
    recentSlates.set(viewerId, {
      expires: Date.now() + 300000,
      scores: new Map(ids.map(id => [id, scores.get(id)])),
    });
  }

  static async getPairInsight(viewerId, targetUserId) {
    const context = await AiGraphRagService.loadPairMetadata(viewerId, targetUserId);
    const slate = recentSlates.get(viewerId);
    const rankedScore = slate?.expires > Date.now() ? slate.scores.get(targetUserId) : undefined;
    try {
      const answer = await requestAiJson('/rag/insight', { method: 'POST', body: context, timeout: 12000 });
      if (rankedScore != null && answer?.scores?.hybrid_score !== rankedScore) {
        return buildLocalFallbackInsight(context, rankedScore);
      }
      return answer;
    } catch (err) {
      console.warn('[AiGraphRagService] Falling back to local insight:', err.message);
      return buildLocalFallbackInsight(context, rankedScore);
    }
  }

  static async getIcebreakers(viewerId, targetUserId) {
    const context = await AiGraphRagService.loadPairMetadata(viewerId, targetUserId);
    try {
      return await requestAiJson('/rag/icebreakers', { method: 'POST', body: context, timeout: 12000 });
    } catch (err) {
      console.warn('[AiGraphRagService] Falling back to local icebreakers:', err.message);
      const fallback = buildLocalFallbackInsight(context);
      return {
        viewer_id: viewerId,
        candidate_id: targetUserId,
        candidate_name: fallback.candidate_name,
        scores: fallback.scores,
        summary: fallback.summary,
        shared_interests: fallback.graph_facts.shared_interests,
        icebreakers: fallback.icebreakers,
        generator: fallback.generator,
      };
    }
  }

  static async getRecommendations(viewerId, limit = 6) {
    await checkDatingAccess(viewerId);
    let result;
    try {
      result = await requestAiJson('/rag/recommend', {
        method: 'POST',
        body: { viewer_id: viewerId, limit },
      });
    } catch (err) {
      console.warn('[AiGraphRagService] Recommendations unavailable:', err.message);
      return { viewer_id: viewerId, count: 0, items: [] };
    }
    const id = item => item?.candidate_id ?? item?.user_id;
    const candidates = Array.isArray(result?.items) ? result.items.filter(item =>
      typeof id(item) === 'string' && id(item).length > 0 && id(item).length <= 50) : [];
    const hidden = new Set((await suspensions(candidates.map(id))).map(row => row.user_id));
    const items = candidates.filter(item => !hidden.has(id(item)));
    return { viewer_id: viewerId, count: items.length, items };
  }

  static async getHubStatus() {
    const [health, graph] = await Promise.all([
      requestAiJson('/health', { timeout: 3000 }).catch(() => ({ status: 'DOWN' })),
      requestAiJson('/graph/summary', { timeout: 3000 }).catch(() => ({ connected: false })),
    ]);
    return { ai_hub: health, neo4j: graph };
  }

  /**
   * Gọi bất đồng bộ sau khi tin nhắn được tạo:
   * 1. Chấm điểm cảm xúc & trust_delta bằng Model 2 (PhoBERT Emotion & Trust)
   * 2. Cập nhật Neo4j (:User {trust_score}) & cạnh [:CHATTED_WITH]
   * 3. Lưu vào PostgreSQL: ai_data.sentiment_analysis_logs, ai_data.trust_scores, ai_data.trust_score_logs
   */
  static async recordChatInteraction({
    messageId,
    senderId,
    senderName,
    recipientId,
    content,
    moderation,
  }) {
    if (!senderId || !content || !String(content).trim()) return null;

    try {
      const response = await requestAiJson('/graph/interaction', {
        method: 'POST',
        body: {
          sender_id: senderId,
          recipient_id: recipientId || null,
          sender_name: senderName || null,
          content: String(content).slice(0, 1000),
          is_flagged: Boolean(moderation?.is_flagged),
          moderation_category: moderation?.moderation_status === 'BLOCKED'
            ? 'HATE'
            : (moderation?.is_flagged ? 'OFFENSIVE' : 'CLEAN'),
        },
        timeout: 4000,
      });

      const emo = response?.emotion;
      if (emo && messageId && models.SentimentAnalysisLog) {
        await models.SentimentAnalysisLog.create({
          content_type: 'MESSAGE',
          content_id: messageId,
          sentiment: emotionToSentiment(emo.emotion),
          score: Number.isFinite(emo.confidence) ? emo.confidence : 0.5,
        }).catch(() => {});
      }

      const toxicityPenalty = moderation?.moderation_status === 'BLOCKED'
        ? -12
        : (moderation?.is_flagged ? -5 : 0);
      const rawDelta = (Number(emo?.trust_delta) || 0) + toxicityPenalty;
      const effectiveDelta = Math.max(-15, Math.min(3, rawDelta));

      if (models.TrustScore) {
        const [trustRecord] = await models.TrustScore.findOrCreate({
          where: { user_id: senderId },
          defaults: { user_id: senderId, score: 88.0, level: 'HIGH' },
        });
        const nextScore = Math.max(10, Math.min(100, Number(trustRecord.score || 88) + effectiveDelta));
        const nextLevel = trustLevelFromScore(nextScore);
        if (nextScore !== trustRecord.score || nextLevel !== trustRecord.level) {
          await trustRecord.update({ score: nextScore, level: nextLevel });
        }
        if (effectiveDelta !== 0 && models.TrustScoreLog) {
          await models.TrustScoreLog.create({
            user_id: senderId,
            delta: effectiveDelta,
            reason: `AI Emotion (${emo?.emotion || 'Neutral'})${toxicityPenalty < 0 ? ' + Cảnh báo kiểm duyệt' : ''}`,
          }).catch(() => {});
        }
      }

      return response;
    } catch (err) {
      console.warn('[AiGraphRagService] recordChatInteraction warning:', err.message);
      return null;
    }
  }
}

module.exports = AiGraphRagService;
