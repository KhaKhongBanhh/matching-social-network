const { Op, QueryTypes, Sequelize } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { getFriendIds, getBlockedUserIds, isBlockedEither, withUserPair } = require('../../friend/helpers/friend.helper');
const { getOrCreateDirectLocked } = require('../../conversation/helpers/directConversation.helper');
const { notifyConversation, notifyUsers } = require('../../conversation/helpers/conversationEvents');
const { positiveDirections, suggestions } = require('../../../config/matchingPolicy');
const { behavioral, hybrid, legacy, discoveryPolicy } = require('../../../config/matchingRankingPolicy');
const { lockPeople } = require('../../ai_data/services/behavioralEvents.service');
const { withMatchingInterests } = require('../../ai_data/services/matchingInterestProfile.service');
const { availableCandidate, discoveryFilters, eligibleUser } = require('../helpers/discoveryEligibility');
const { availableMatch } = require('../helpers/suspension');
const { formatDatingCatalogFields, datingCatalog } = require('../helpers/datingCatalog');
const { presentCards, hybridEvidence } = require('./behavioralTracking.service');
const { recordUnmatch } = require('../../ai_data/services/matchingOutcome.service');
const { demoAccountEnabled, demoEnabled, observeShadow, rerankDemo } = require('../../ai_data/services/matchingShadow');
const { createMatchingBatch } = require('../helpers/matchingBatch');
const { rankCandidates, selectRankedCandidates, explainMatch } = require('../helpers/matchingRanker');
const { bioEmbeddingEnabled, localEmbeddingEnabled, rerankFixtureBios } = require('./bioEmbeddingQA.service');
const { bioInterestPilotEnabled, rankFixtureInterests } = require('./bioInterestPilot.service');
const { buildBehavioralScorer } = require('../helpers/behavioralRanking');
const {
  DATING_USER_ATTRIBUTES, MATCH_USER_ATTRIBUTES, calculateAge,
  formatMedia, sortMedia, formatDatingUser, requireDatingProfile, requireActiveProfile, requireEligibleUser,
} = require('../helpers/dating.helper');

const { DatingProfile, DatingMedia, DatingPreference, DatingMatch, Friendship, Message, User } = models;
const participant = userId => ({ [Op.or]: [{ user_id_1: userId }, { user_id_2: userId }] });
const peerId = (row, userId) => row.user_id_1 === userId ? row.user_id_2 : row.user_id_1;

const formatCard = profile => ({
  dating_profile_id: profile.dating_profile_id,
  user: formatDatingUser(profile.user),
  bio: profile.bio,
  media: sortMedia(profile.media).map(formatMedia),
  age: calculateAge(profile.user.date_of_birth),
  ...formatDatingCatalogFields(profile),
});

function formatDiscoverCard(row, media, distances, counts) {
  row.media = media.filter(item => item.dating_profile_id === row.dating_profile_id);
  const distance = distances.get(row.region_code);
  return {
    ...formatCard(row),
    mutual_friends_count: counts.get(row.user_id) || 0,
    ...(distance !== undefined && { distance_km: Math.round(distance) }),
  };
}

const reciprocalConditions = `$viewerAge >= COALESCE("preference"."min_age", $minimumAge)
  AND ("preference"."max_age" IS NULL OR $viewerAge <= "preference"."max_age")
  AND (COALESCE("preference"."preferred_gender", 'ANY') = 'ANY'
    OR "preference"."preferred_gender"::text = $viewerGender)
  AND ("preference"."distance_filter_enabled" = FALSE
    OR (CAST($viewerDistances AS jsonb) ->> "DatingProfile"."region_code")::double precision
      <= COALESCE("preference"."max_distance_km", $fallbackRadius))`;

// Keep null when the reverse preference cannot be evaluated. SQL's
// three-valued AND still returns false for a known mismatch.
const reciprocalEvidence = Sequelize.literal(`CASE WHEN "preference"."pref_id" IS NOT NULL
  THEN (${reciprocalConditions}) ELSE NULL END`);
const legacyReciprocalFit = Sequelize.literal(`CASE WHEN "preference"."pref_id" IS NOT NULL
  AND (${reciprocalConditions}) THEN 1 ELSE 0 END`);

function discoveryViewer(userId) {
  return requireActiveProfile(userId, {
    include: [
      { model: DatingPreference, as: 'preference' },
      { model: User, as: 'user', attributes: ['date_of_birth', 'gender'] },
    ],
  });
}

function candidateQuery(userId, profile) {
  const { distances, profileWhere, userWhere } = discoveryFilters(profile);
  const where = { is_active: true, ...profileWhere, [Op.and]: availableCandidate };
  const bind = {
    viewer: userId,
    minimumAge: suggestions.minimumAge,
    fallbackRadius: suggestions.fallbackRadiusKm,
    viewerAge: calculateAge(profile.user.date_of_birth),
    viewerGender: profile.user.gender,
    viewerDistances: JSON.stringify(Object.fromEntries(distances)),
  };
  const preference = { model: DatingPreference, as: 'preference', attributes: [], required: false };
  return { distances, where, bind, preference, userWhere };
}

function sameScoringDeclarations(card, candidate) {
  const tags = card.interest_tags ?? [];
  const scoredTags = candidate.interest_tags ?? [];
  return card.dating_goal === candidate.dating_goal && tags.length === scoredTags.length &&
    tags.every((id, index) => id === scoredTags[index]);
}

class MatchService {
  static async getRestoredCard(userId, targetId, viewer, transaction) {
    const preference = await DatingPreference.findOne({ where: { dating_profile_id: viewer.dating_profile_id }, transaction });
    const { distances, profileWhere, userWhere } = discoveryFilters({ preference, region_code: viewer.region_code });
    const profile = await DatingProfile.findOne({
      where: { user_id: targetId, is_active: true, ...profileWhere, [Op.and]: availableCandidate },
      include: [eligibleUser('user', DATING_USER_ATTRIBUTES, userWhere)],
      bind: { viewer: userId }, transaction,
    });
    if (!profile) return null;
    const [media, friends] = await Promise.all([
      DatingMedia.findAll({ where: { dating_profile_id: profile.dating_profile_id }, transaction }),
      getFriendIds(userId, { transaction }),
    ]);
    const counts = await MatchService.countMutualFriends(friends, [targetId], transaction);
    return formatDiscoverCard(profile, media, distances, counts);
  }

  static async getSuggestions(userId, limit = suggestions.defaultLimit) {
    return (await MatchService.getSuggestionBatch(userId, { limit })).items;
  }

  static async getSuggestionBatch(userId, { limit = suggestions.defaultLimit, batchToken, sessionId } = {}) {
    const policy = discoveryPolicy();
    const options = { batchToken };
    let result;
    if (policy !== 'legacy') {
      let learned;
      try {
        if (policy === 'behavioral') {
          const ranked = await MatchService.behavioralSuggestions(userId, limit, options);
          result = ranked?.result;
          learned = ranked?.learned;
        }
        result ??= await MatchService.hybridSuggestions(userId, limit, options);
      } catch (error) {
        // Validation, authorization and shared DB failures are not ranking errors.
        if (error instanceof ApiError || error?.name?.startsWith('Sequelize')) throw error;
        console.warn('Discover ranking unavailable. Using the legacy matching policy.');
      }
      if (learned && result?.items.length) {
        const presented = await MatchService.presentBehavioralSuggestions(userId, result, learned, options, sessionId);
        if (presented) return presented;
        result = await MatchService.hybridSuggestions(userId, limit, { batchToken: result.batch });
      }
    }
    result ??= await MatchService.legacySuggestions(userId, limit);
    return MatchService.presentSuggestionResult(userId, result, options, sessionId);
  }

  static async loadBehavioralProfile(userId) {
    const asOf = new Date();
    return withMatchingInterests(userId, (profile, _transaction, { revision }) => ({
      asOf, revision, behavioralScorer: buildBehavioralScorer(profile),
    }), { asOf, includeDeclared: false });
  }

  static async behavioralSuggestions(userId, limit, options) {
    try {
      const learned = await MatchService.loadBehavioralProfile(userId);
      if (!learned?.behavioralScorer) return null;
      const result = await MatchService.hybridSuggestions(userId, limit, { ...options, behavioralScorer: learned.behavioralScorer });
      return { result, learned };
    } catch {
      // The behavioral adapter is optional. The M4 fallback repeats the normal
      // eligibility query, so existing validation/DB failures still surface.
      console.warn('Behavioral ranking unavailable. Using matching-v2.');
      return null;
    }
  }

  static async presentBehavioralSuggestions(userId, result, learned, opts, sessionId) {
    let presenting = false;
    try {
      return await sequelize.transaction(async transaction => {
        // Acquire the existing M5 participant locks first, in the common
        // sorted order. Reuse this transaction to validate the profile and
        // capture the final slate while its grants/source cannot change.
        await lockPeople([userId, ...result.items.map(item => item.user.user_id)], transaction);
        return withMatchingInterests(userId, (_profile, tx, { revision }) => {
          if (revision !== learned.revision) return null;
          presenting = true;
          return MatchService.presentSuggestionResult(userId, result, opts, sessionId, tx);
        }, { transaction, includeDeclared: false, asOf: learned.asOf });
      });
    } catch (error) {
      if (presenting) throw error;
      console.warn('Behavioral ranking verification unavailable. Using matching-v2.');
      return null;
    }
  }

  static async presentSuggestionResult(userId, result, { batchToken }, sessionId, transaction) {
    const { evidence, rankedAt, policyVersion, embeddingStatus, embeddingMethod, ...batchResult } = result;
    const batch = result.batch ?? createMatchingBatch(userId, { token: batchToken }).batch;
    const demo = demoEnabled(userId);
    const demoItems = demo ? await rerankDemo(userId, result) : null;
    if (embeddingStatus) batchResult.matchingAiStatus = embeddingStatus;
    if (embeddingMethod) batchResult.matchingAiMethod = embeddingMethod;
    if (demoAccountEnabled(userId)) batchResult.matchingAiStatus = demoItems ? 'applied' : 'default';
    // Fixture-only previews do not write production policy-attributed events.
    const fixtureOrder = embeddingStatus === 'applied' || embeddingMethod === 'declared-interests';
    const fixtureItems = demoItems ?? (fixtureOrder ? result.items : null);
    batchResult.items = fixtureItems ?? await presentCards(userId, result.items, {
      batch, sessionId, rankedAt, evidence, surface: 'DISCOVER', taxonomyVersion: datingCatalog.taxonomy_version,
      policyVersion: policyVersion ?? legacy.version,
    }, transaction);
    if (!result.batch) batchResult.presentationBatch = batch;
    if (!demo) observeShadow(userId, result);
    return batchResult;
  }

  static async inspectSuggestions(userId, { limit = suggestions.defaultLimit, batchToken, policy = discoveryPolicy(), seed } = {}) {
    if (!['development', 'test'].includes(process.env.NODE_ENV)) throw new Error('Discover inspection is available only in development or test.');
    if (!Number.isInteger(limit) || limit < 1 || limit > suggestions.maxLimit) throw new Error('Invalid inspection limit.');
    if (!['legacy', 'hybrid', 'behavioral'].includes(policy)) throw new Error('Invalid inspection policy.');
    const start = performance.now();
    const options = { batchToken, seed, inspect: true };
    const revised = policy === 'behavioral' ? await MatchService.behavioralSuggestions(userId, limit, options) : null;
    const result = policy === 'legacy'
      ? await MatchService.legacySuggestions(userId, limit, true)
      : revised?.result ?? await MatchService.hybridSuggestions(userId, limit, options);
    result.diagnostics.executionMs = performance.now() - start;
    return result;
  }

  static async hybridSuggestions(userId, limit, { batchToken, seed, inspect, behavioralScorer } = {}) {
    const batch = createMatchingBatch(userId, { token: batchToken, seed });
    const profile = await discoveryViewer(userId);
    const { distances, where, bind, preference, userWhere } = candidateQuery(userId, profile);
    const localRanker = localEmbeddingEnabled(userId);
    const interestPilot = !behavioralScorer && bioInterestPilotEnabled(userId);
    // Full eligible pool, with only the fields needed for scoring. In particular
    // a random pre-limit cannot discard high-signal declarations.
    const candidates = await DatingProfile.findAll({
      attributes: ['dating_profile_id', 'user_id', 'dating_goal', 'interest_tags', [reciprocalEvidence, 'reciprocal_fit']],
      bind, where, raw: true,
      include: [eligibleUser('user', [], userWhere), preference],
    });
    const rankedAt = new Date();
    const rag = require('../../ai_data/services/aiGraphRag.service');
    const compatibility = candidates.length > 1
      ? await rag.discoveryScores(userId, candidates.map(c => c.user_id))
      : null;
    const options = { limit, seed: batch.seed, behavioralScorer, compatibility };
    let { ranked, selected, baselineRanked } = rankCandidates(profile, candidates, options);
    let embeddingStatus, embeddingMethod;
    if (!compatibility && !behavioralScorer && bioEmbeddingEnabled(userId)) {
      let semanticOrder = !interestPilot || localRanker
        ? await rerankFixtureBios(profile, ranked, DatingProfile)
        : null;
      if (interestPilot && !semanticOrder?.waiting) {
        const refined = await rankFixtureInterests(profile, semanticOrder?.order ?? ranked, (ids, transaction) => DatingProfile.findAll({
          attributes: ['dating_profile_id', 'user_id', 'bio'], bind,
          where: { ...where, dating_profile_id: { [Op.in]: ids } },
          include: [eligibleUser('user', [], userWhere)], raw: true, transaction,
        }));
        if (semanticOrder?.method !== 'embedding') {
          semanticOrder = refined ?? semanticOrder;
        } else if (refined?.method === 'gemini-interests') {
          semanticOrder = { ...refined, method: 'embedding-gemini-interests' };
        } else if (refined?.waiting) {
          semanticOrder = { ...semanticOrder, waiting: true };
        }
      }
      embeddingStatus = semanticOrder && semanticOrder.method !== 'declared-interests' ? 'applied' : 'default';
      if (semanticOrder) {
        if (semanticOrder.waiting) embeddingStatus = 'pending';
        ranked = semanticOrder.order;
        embeddingMethod = semanticOrder.method;
        selected = selectRankedCandidates(ranked, options);
      }
    }
    const selectedIds = selected.map(({ candidate }) => candidate.dating_profile_id);
    // Recheck eligibility while fetching the display payload, including any
    // reverse rejection or block committed since the ranked read.
    const rows = selectedIds.length ? await DatingProfile.findAll({
      bind: { viewer: userId }, where: { ...where, dating_profile_id: { [Op.in]: selectedIds } },
      include: [eligibleUser('user', DATING_USER_ATTRIBUTES, userWhere)],
    }) : [];
    const rowsById = new Map(rows.map(row => [row.dating_profile_id, row]));
    const [friends, media] = rows.length ? await Promise.all([
      getFriendIds(userId),
      DatingMedia.findAll({ where: { dating_profile_id: rows.map(row => row.dating_profile_id) } }),
    ]) : [[], []];
    const counts = await MatchService.countMutualFriends(friends, rows.map(row => row.user_id));
    const items = selected.flatMap(entry => {
      const row = rowsById.get(entry.candidate.dating_profile_id);
      if (!row) return [];
      const reasons = sameScoringDeclarations(row, entry.candidate) ? explainMatch(entry) : [];
      return [{ ...formatDiscoverCard(row, media, distances, counts), match_reasons: reasons }];
    });
    const selection = selected.map(entry => ({
      id: entry.candidate.dating_profile_id, ...entry.selection,
      probabilityScope: 'conditional_on_ranked_pool',
      returned: rowsById.has(entry.candidate.dating_profile_id),
    }));
    const policyVersion = behavioralScorer ? behavioral.version : hybrid.version;
    const result = { items, batch: batch.batch, nextBatch: batch.nextBatch, selection, policyVersion, embeddingStatus, embeddingMethod };
    if (!inspect) {
      const exploration = selected.find(entry => entry.selection.kind === 'exploration')?.selection;
      const returned = selected.filter(entry => rowsById.has(entry.candidate.dating_profile_id));
      const evidence = returned.map(entry => hybridEvidence(entry, profile, rankedAt, ranked.length, exploration, selected.length));
      if (compatibility) {
        rag.rememberSlate(userId, items, compatibility);
        for (const event of evidence) {
          event.payload.sampling_policy_version = 'compatibility-top-v1';
          event.snapshot.scorer_version = 'compatibility-v1';
        }
      }
      return { ...result, rankedAt, evidence };
    }
    const debugEntries = ranked.map(entry => ({
      id: entry.candidate.dating_profile_id, position: entry.position, features: entry.features, scores: entry.scores,
    }));
    result.diagnostics = {
      policyVersion,
      eligibleCount: candidates.length,
      candidatePoolSize: candidates.length,
      candidates: debugEntries.slice().sort((a, b) => a.position - b.position),
      ranked: debugEntries.map(entry => entry.id),
      ...(baselineRanked && { baselineRanked: baselineRanked.map(entry => entry.candidate.dating_profile_id) }),
      selected: selection,
    };
    return result;
  }

  static async legacySuggestions(userId, limit, inspect = false) {
    const profile = await discoveryViewer(userId);
    const { distances, where, bind, preference, userWhere } = candidateQuery(userId, profile);
    const candidates = await DatingProfile.findAll({
      attributes: { include: [[legacyReciprocalFit, 'reciprocal_fit']] },
      bind, where,
      include: [eligibleUser('user', DATING_USER_ATTRIBUTES, userWhere), preference],
      order: [[Sequelize.col('reciprocal_fit'), 'DESC'], Sequelize.literal('RANDOM()')],
      limit: limit * suggestions.candidatePoolMultiplier,
    });
    const ids = candidates.map(row => row.user_id);
    const friends = await getFriendIds(userId);
    const counts = await MatchService.countMutualFriends(friends, ids);
    const rankedAt = new Date();
    const ranked = candidates.slice().sort((a, b) =>
      b.get('reciprocal_fit') - a.get('reciprocal_fit') ||
      (counts.get(b.user_id) || 0) - (counts.get(a.user_id) || 0),
    );
    const selected = ranked.slice(0, limit);
    const media = await DatingMedia.findAll({ where: { dating_profile_id: selected.map(row => row.dating_profile_id) } });
    const items = selected.map(row => formatDiscoverCard(row, media, distances, counts));
    if (!inspect) {
      const evidence = selected.map(row => ({
        payload: { selection_kind: 'legacy', sampling_policy_version: 'legacy-v1' },
        snapshot: {
          ranked_at: rankedAt.toISOString(), scorer_version: 'legacy-v1',
          reverse_preference: Boolean(row.get('reciprocal_fit')), mutual_friends_count: counts.get(row.user_id) || 0,
        },
      }));
      return { items, rankedAt, evidence };
    }
    const eligibleCount = await DatingProfile.count({
      where, bind: { viewer: userId }, include: [eligibleUser('user', [], userWhere)],
    });
    return { items, diagnostics: {
      policyVersion: legacy.version,
      eligibleCount,
      candidatePoolSize: candidates.length,
      candidates: candidates.map((row, index) => ({
        id: row.dating_profile_id,
        position: index + 1,
        features: { reversePreference: Boolean(row.get('reciprocal_fit')), mutualFriends: counts.get(row.user_id) || 0 },
      })),
      ranked: ranked.map(row => row.dating_profile_id),
      selected: selected.map(row => ({ id: row.dating_profile_id, kind: 'legacy', conditionalProbability: null })),
    } };
  }

  static async countMutualFriends(myFriendIds, candidateIds, transaction) {
    const counts = new Map();
    if (!myFriendIds.length || !candidateIds.length) return counts;
    const friendships = await Friendship.findAll({
      where: { [Op.or]: [
        { user_id_1: candidateIds, user_id_2: myFriendIds },
        { user_id_1: myFriendIds, user_id_2: candidateIds },
      ] },
      attributes: ['user_id_1', 'user_id_2'],
      transaction,
    });
    const friendIds = new Set(myFriendIds);
    const candidates = new Set(candidateIds);
    friendships.forEach(({ user_id_1: a, user_id_2: b }) => {
      if (candidates.has(a) && friendIds.has(b)) counts.set(a, (counts.get(a) || 0) + 1);
      if (candidates.has(b) && friendIds.has(a)) counts.set(b, (counts.get(b) || 0) + 1);
    });
    return counts;
  }

  static async getIncomingLikes(userId, { page, limit, offset, sessionId, batchToken }) {
    await requireActiveProfile(userId);
    const rankedAt = new Date();
    const inbound = 'FROM dating.swipe_interactions s WHERE s.swiper_id = "DatingProfile"."user_id" AND s.swiped_id = $viewer AND s.direction::text = ANY(CAST($positiveDirections AS text[]))';
    const { count, rows } = await DatingProfile.findAndCountAll({
      attributes: { include: [[Sequelize.literal('(SELECT s.direction ' + inbound + ')'), 'like_direction']] },
      where: {
        is_active: true,
        [Op.and]: [availableCandidate, Sequelize.literal('EXISTS (SELECT 1 ' + inbound + ')')],
      },
      bind: { viewer: userId, positiveDirections },
      include: [eligibleUser('user', DATING_USER_ATTRIBUTES)],
      order: [[Sequelize.literal('(SELECT s.created_at ' + inbound + ')'), 'DESC'], ['dating_profile_id', 'DESC']],
      limit, offset,
    });
    const media = await DatingMedia.findAll({ where: { dating_profile_id: rows.map(row => row.dating_profile_id) } });
    const items = rows.map(row => {
      row.media = media.filter(item => item.dating_profile_id === row.dating_profile_id);
      return { ...formatCard(row), like_direction: row.get('like_direction') };
    });
    const { batch } = createMatchingBatch(userId, { token: batchToken });
    const evidence = rows.map(() => ({ payload: {
      selection_kind: 'incoming', sampling_policy_version: 'incoming-v1', eligible_pool_size: count,
    } }));
    const presented = await presentCards(userId, items, {
      batch, sessionId, rankedAt, offset, evidence, surface: 'INCOMING_LIKES_GRID', policyVersion: 'incoming-v1',
    });
    return { items: presented, meta: { ...getPaginationMeta(page, limit, count), batch } };
  }

  static async getMatches(userId, { page, limit, offset }) {
    await requireDatingProfile(userId);
    const blocked = await getBlockedUserIds(userId);
    const { count, rows } = await DatingMatch.findAndCountAll({
      where: {
        ...availableMatch,
        is_active: true,
        [Op.or]: [
          { user_id_1: userId, user_id_2: { [Op.notIn]: blocked } },
          { user_id_2: userId, user_id_1: { [Op.notIn]: blocked } },
        ],
      },
      include: [eligibleUser('user1', MATCH_USER_ATTRIBUTES), eligibleUser('user2', MATCH_USER_ATTRIBUTES)],
      order: [['matched_at', 'DESC'], ['match_id', 'DESC']],
      limit, offset,
    });
    const conversationByUser = await MatchService.mapConversations(userId, rows.map(row => peerId(row, userId)));
    const items = await Promise.all(rows.map(async match => {
      const peer = match.user_id_1 === userId ? match.user2 : match.user1;
      const chat = conversationByUser.get(peer.user_id);
      const lastMessage = chat ? await Message.findOne({
        where: { conversation_id: chat.conversation_id, is_deleted: false,
          ...(chat.cleared_at && { createdAt: { [Op.gt]: chat.cleared_at } }) },
        order: [['createdAt', 'DESC'], ['message_id', 'DESC']],
        attributes: ['message_id', 'content', 'type', 'sender_id', 'createdAt'],
      }) : null;
      return {
        match_id: match.match_id,
        matched_user: { user_id: peer.user_id, full_name: peer.full_name, avatar_url: peer.avatar_url },
        conversation_id: chat?.conversation_id ?? null,
        dating_conversation: chat?.dating_match_id === match.match_id,
        last_message: lastMessage ? {
          message_id: lastMessage.message_id, content: lastMessage.content, type: lastMessage.type,
          sender_id: lastMessage.sender_id, created_at: lastMessage.createdAt,
        } : null,
        is_active: match.is_active,
        matched_at: match.matched_at,
      };
    }));
    return { items, meta: getPaginationMeta(page, limit, count) };
  }

  static async mapConversations(userId, otherUserIds, transaction) {
    if (!otherUserIds.length) return new Map();
    const sql = [
      'SELECT DISTINCT ON (peer.user_id) peer.user_id, c.conversation_id, c.dating_match_id, mine.cleared_at',
      'FROM conversation.conversations c',
      'JOIN conversation.conversation_members mine ON mine.conversation_id = c.conversation_id AND mine.user_id = :viewer',
      'JOIN conversation.conversation_members peer ON peer.conversation_id = c.conversation_id AND peer.user_id IN (:peers)',
      "WHERE c.type = 'DIRECT' AND (SELECT COUNT(*) FROM conversation.conversation_members m WHERE m.conversation_id = c.conversation_id) = 2",
      'ORDER BY peer.user_id, c.created_at ASC, c.conversation_id ASC',
    ].join('\n');
    const rows = await sequelize.query(sql, { replacements: { viewer: userId, peers: otherUserIds }, type: QueryTypes.SELECT, transaction });
    return new Map(rows.map(row => [row.user_id, row]));
  }

  static async openConversation(userId, matchId) {
    const where = { ...participant(userId), match_id: matchId, is_active: true };
    const match = await DatingMatch.findOne({ where });
    if (!match) throw ApiError.notFound('Không tìm thấy tương hợp.');
    const otherId = peerId(match, userId);
    const result = await withUserPair(userId, otherId, async transaction => {
      await requireDatingProfile(userId, { transaction });
      try {
        await requireDatingProfile(otherId, { transaction });
      } catch (error) {
        if ([403, 404].includes(error.statusCode)) throw ApiError.notFound('Không tìm thấy tương hợp.');
        throw error;
      }
      const current = await DatingMatch.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
      if (!current || await isBlockedEither(userId, otherId, { transaction })) throw ApiError.notFound('Không tìm thấy tương hợp.');
      return getOrCreateDirectLocked(userId, otherId, transaction, { datingMatchId: matchId });
    }, true);
    if (result.created) await notifyConversation(result.conversationId);
    return { conversation_id: result.conversationId };
  }

  static async unmatch(userId, matchId) {
    const where = { ...participant(userId), match_id: matchId };
    const match = await DatingMatch.findOne({ where });
    if (!match) throw ApiError.notFound('Không tìm thấy tương hợp.');
    const otherId = peerId(match, userId);
    const result = await withUserPair(userId, otherId, async transaction => {
      await requireEligibleUser(userId, transaction);
      const current = await DatingMatch.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
      if (!current) throw ApiError.notFound('Không tìm thấy tương hợp.');
      if (!current.is_active) return null;
      await current.update({ is_active: false }, { transaction });
      await recordUnmatch(userId, otherId, current, transaction);
      const linked = await models.Conversation.findOne({
        where: { dating_match_id: matchId }, attributes: ['conversation_id'], transaction,
      });
      const chat = linked ?? (await MatchService.mapConversations(userId, [otherId], transaction)).get(otherId);
      return { conversationId: chat?.conversation_id ?? null };
    });
    if (result) notifyUsers([userId, otherId], result.conversationId, 'dating');
    return { match_id: matchId, is_active: false };
  }
}

module.exports = MatchService;
