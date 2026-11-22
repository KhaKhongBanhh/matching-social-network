const { Op, QueryTypes, Sequelize } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { getFriendIds, getBlockedUserIds, isBlockedEither, withUserPair } = require('../../friend/helpers/friend.helper');
const { getOrCreateDirectLocked } = require('../../conversation/helpers/directConversation.helper');
const { notifyConversation, notifyUsers } = require('../../conversation/helpers/conversationEvents');
const { regionDistances } = require('../helpers/datingRegions');
const {
  DATING_USER_ATTRIBUTES, MATCH_USER_ATTRIBUTES, calculateAge, getBirthDateRange,
  formatMedia, sortMedia, formatDatingUser, requireDatingProfile, requireActiveProfile, requireEligibleUser, adultBirthDate, eligibleAccount,
} = require('../helpers/dating.helper');

const { DatingProfile, DatingMedia, DatingPreference, DatingMatch, SwipeInteraction, Friendship, Message, User } = models;
const participant = userId => ({ [Op.or]: [{ user_id_1: userId }, { user_id_2: userId }] });
const peerId = (row, userId) => row.user_id_1 === userId ? row.user_id_2 : row.user_id_1;

const eligibleUser = (as, attributes, where = {}) => ({
  model: User, as, attributes, required: true,
  where: { date_of_birth: adultBirthDate(), ...where }, include: [eligibleAccount()],
});

const formatCard = profile => ({
  dating_profile_id: profile.dating_profile_id,
  user: formatDatingUser(profile.user),
  bio: profile.bio,
  media: sortMedia(profile.media).map(formatMedia),
  age: calculateAge(profile.user.date_of_birth),
});

// Rank before sampling so a compatible profile can qualify even with a small limit.
const reciprocalFit = Sequelize.literal(`CASE WHEN "preference"."pref_id" IS NOT NULL
  AND $viewerAge >= COALESCE("preference"."min_age", 18)
  AND ("preference"."max_age" IS NULL OR $viewerAge <= "preference"."max_age")
  AND (COALESCE("preference"."preferred_gender", 'ANY') = 'ANY'
    OR "preference"."preferred_gender"::text = $viewerGender)
  AND ("preference"."distance_filter_enabled" = FALSE
    OR (CAST($viewerDistances AS jsonb) ->> "DatingProfile"."region_code")::double precision
      <= COALESCE("preference"."max_distance_km", 100))
  THEN 1 ELSE 0 END`);

async function excludedIds(userId) {
  const [swipes, blocks, matches] = await Promise.all([
    SwipeInteraction.findAll({ where: { swiper_id: userId }, attributes: ['swiped_id'] }),
    getBlockedUserIds(userId),
    DatingMatch.findAll({ where: participant(userId), attributes: ['user_id_1', 'user_id_2'] }),
  ]);
  return [...new Set([userId, ...blocks, ...swipes.map(row => row.swiped_id), ...matches.map(row => peerId(row, userId))])];
}

class MatchService {
  static async getSuggestions(userId, limit = 10) {
    const profile = await requireActiveProfile(userId, {
      include: [
        { model: DatingPreference, as: 'preference' },
        { model: User, as: 'user', attributes: ['date_of_birth', 'gender'] },
      ],
    });
    const preference = profile.preference;
    const distances = regionDistances(profile.region_code);
    const radius = preference?.max_distance_km ?? 100;
    const filterByDistance = preference?.distance_filter_enabled === true;
    const nearbyCodes = filterByDistance
      ? [...distances].filter(([, km]) => km <= radius).map(([code]) => code)
      : null;
    if (nearbyCodes?.length === 0) return [];
    const [excluded, friends] = await Promise.all([excludedIds(userId), getFriendIds(userId)]);
    const { latest, earliest } = getBirthDateRange(Math.max(preference?.min_age ?? 18, 18), preference?.max_age ?? null);
    const userWhere = {
      date_of_birth: { [Op.lte]: latest, ...(earliest && { [Op.gte]: earliest }) },
      ...(preference?.preferred_gender && preference.preferred_gender !== 'ANY' && { gender: preference.preferred_gender }),
    };
    const candidates = await DatingProfile.findAll({
      attributes: { include: [[reciprocalFit, 'reciprocal_fit']] },
      bind: {
        viewerAge: calculateAge(profile.user.date_of_birth),
        viewerGender: profile.user.gender,
        viewerDistances: JSON.stringify(Object.fromEntries(distances)),
      },
      where: {
        is_active: true, user_id: { [Op.notIn]: excluded },
        ...(nearbyCodes && { region_code: { [Op.in]: nearbyCodes } }),
      },
      include: [
        eligibleUser('user', DATING_USER_ATTRIBUTES, userWhere),
        { model: DatingPreference, as: 'preference', attributes: [], required: false },
      ],
      order: [[Sequelize.col('reciprocal_fit'), 'DESC'], Sequelize.literal('RANDOM()')],
      limit: limit * 5,
    });
    const ids = candidates.map(row => row.user_id);
    const counts = await MatchService.countMutualFriends(friends, ids);
    const selected = candidates.sort((a, b) =>
      b.get('reciprocal_fit') - a.get('reciprocal_fit') ||
      (counts.get(b.user_id) || 0) - (counts.get(a.user_id) || 0),
    ).slice(0, limit);
    const media = await DatingMedia.findAll({ where: { dating_profile_id: selected.map(row => row.dating_profile_id) } });
    return selected.map(row => {
      row.media = media.filter(item => item.dating_profile_id === row.dating_profile_id);
      const distance = distances.get(row.region_code);
      return {
        ...formatCard(row),
        mutual_friends_count: counts.get(row.user_id) || 0,
        ...(distance !== undefined && { distance_km: Math.round(distance) }),
      };
    });
  }

  static async countMutualFriends(myFriendIds, candidateIds) {
    const counts = new Map();
    if (!myFriendIds.length || !candidateIds.length) return counts;
    const friendships = await Friendship.findAll({
      where: { [Op.or]: [
        { user_id_1: candidateIds, user_id_2: myFriendIds },
        { user_id_1: myFriendIds, user_id_2: candidateIds },
      ] },
      attributes: ['user_id_1', 'user_id_2'],
    });
    const friendIds = new Set(myFriendIds);
    const candidates = new Set(candidateIds);
    friendships.forEach(({ user_id_1: a, user_id_2: b }) => {
      if (candidates.has(a) && friendIds.has(b)) counts.set(a, (counts.get(a) || 0) + 1);
      if (candidates.has(b) && friendIds.has(a)) counts.set(b, (counts.get(b) || 0) + 1);
    });
    return counts;
  }

  static async getIncomingLikes(userId, { page, limit, offset }) {
    await requireActiveProfile(userId);
    const excluded = await excludedIds(userId);
    const inbound = 'FROM dating.swipe_interactions s WHERE s.swiper_id = "DatingProfile"."user_id" AND s.swiped_id = $viewer AND s.direction IN (\'RIGHT\', \'SUPER\')';
    const { count, rows } = await DatingProfile.findAndCountAll({
      attributes: { include: [[Sequelize.literal('(SELECT s.direction ' + inbound + ')'), 'like_direction']] },
      where: {
        is_active: true,
        user_id: { [Op.notIn]: excluded },
        [Op.and]: Sequelize.literal('EXISTS (SELECT 1 ' + inbound + ')'),
      },
      bind: { viewer: userId },
      include: [eligibleUser('user', DATING_USER_ATTRIBUTES)],
      order: [[Sequelize.literal('(SELECT s.created_at ' + inbound + ')'), 'DESC'], ['dating_profile_id', 'DESC']],
      limit, offset,
    });
    const media = await DatingMedia.findAll({ where: { dating_profile_id: rows.map(row => row.dating_profile_id) } });
    const items = rows.map(row => {
      row.media = media.filter(item => item.dating_profile_id === row.dating_profile_id);
      return { ...formatCard(row), like_direction: row.get('like_direction') };
    });
    return { items, meta: getPaginationMeta(page, limit, count) };
  }

  static async getMatches(userId, { page, limit, offset }) {
    await requireDatingProfile(userId);
    const blocked = await getBlockedUserIds(userId);
    const { count, rows } = await DatingMatch.findAndCountAll({
      where: {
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
      await requireDatingProfile(otherId, { transaction });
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
