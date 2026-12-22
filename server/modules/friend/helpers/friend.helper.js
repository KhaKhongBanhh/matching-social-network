const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');

const { Account, User, Friendship, FriendRequest, UserBlock } = models;

// Shared by relationship writes and profile reads. Also locks absent relations.
const withUserPair = async (first, second, work, requireActive = false) => {
  if (![first, second].every(id => typeof id === 'string' && id.length > 0 && id.length <= 50)) {
    throw ApiError.notFound('Không tìm thấy người dùng');
  }
  return sequelize.transaction(async transaction => {
    const accountIds = [];
    for (const id of [...new Set([first, second])].sort()) {
      const user = await User.findByPk(id, { attributes: ['user_id', 'account_id'], transaction, lock: transaction.LOCK.UPDATE });
      if (!user) throw ApiError.notFound('Không tìm thấy người dùng');
      accountIds.push(user.account_id);
    }
    if (await Account.count({ where: { account_id: { [Op.in]: accountIds }, role: 'USER', ...(requireActive && { is_active: true }) }, transaction }) !== accountIds.length) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }
    return work(transaction);
  });
};

/**
 * Các field cơ bản của user khi trả về trong danh sách (bạn bè, lời mời, người bị chặn,...)
 */
const USER_BASIC_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url'];
const USER_CARD_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url', 'bio'];

/**
 * Điều kiện where cho 1 cặp user trong bảng friendships (không phân biệt thứ tự)
 */
const friendshipPairWhere = (userId1, userId2) => ({
  [Op.or]: [
    { user_id_1: userId1, user_id_2: userId2 },
    { user_id_1: userId2, user_id_2: userId1 },
  ],
});

/**
 * Tìm friendship giữa 2 user
 * @returns {Promise<Friendship|null>}
 */
const findFriendship = (userId1, userId2, options = {}) => Friendship.findOne({
  where: friendshipPairWhere(userId1, userId2),
  ...options,
});

const readRelationship = async (viewerId, targetId, options = {}) => {
  if (viewerId === targetId) return { status: 'SELF' };
  const [myBlock, theirBlock] = await Promise.all([
    UserBlock.findOne({ where: { blocker_id: viewerId, blocked_id: targetId }, attributes: ['block_id'], ...options }),
    UserBlock.findOne({ where: { blocker_id: targetId, blocked_id: viewerId }, attributes: ['block_id'], ...options }),
  ]);
  if (myBlock) return { status: 'BLOCKED', block_id: myBlock.block_id };
  if (theirBlock) throw ApiError.notFound('Không tìm thấy người dùng');
  const friendship = await findFriendship(viewerId, targetId, { attributes: ['friendship_id'], ...options });
  if (friendship) return { status: 'FRIENDS', friendship_id: friendship.friendship_id };
  const pending = await FriendRequest.findOne({ where: { status: 'PENDING', [Op.or]: [
    { sender_id: viewerId, receiver_id: targetId }, { sender_id: targetId, receiver_id: viewerId },
  ] }, attributes: ['request_id', 'sender_id'], ...options });
  return pending ? { status: pending.sender_id === viewerId ? 'REQUEST_SENT' : 'REQUEST_RECEIVED', request_id: pending.request_id } : { status: 'NONE' };
};

/**
 * Kiểm tra 2 user có phải bạn bè không
 * @param {string} userId1
 * @param {string} userId2
 * @returns {Promise<boolean>}
 */
const areFriends = async (userId1, userId2, options = {}) => {
  if (!userId1 || !userId2 || userId1 === userId2) return false;
  const friendship = await findFriendship(userId1, userId2, { attributes: ['friendship_id'], ...options });
  return !!friendship;
};

/**
 * Kiểm tra blockerId có chặn blockedId không (1 chiều)
 * @param {string} blockerId
 * @param {string} blockedId
 * @returns {Promise<boolean>}
 */
const isBlocked = async (blockerId, blockedId) => {
  const block = await UserBlock.findOne({
    where: { blocker_id: blockerId, blocked_id: blockedId },
    attributes: ['block_id'],
  });
  return !!block;
};

/**
 * Kiểm tra block status 2 chiều
 * @returns {Promise<boolean>}
 */
const isBlockedEither = async (userId1, userId2, options = {}) => {
  if (!userId1 || !userId2) return false;
  const block = await UserBlock.findOne({
    where: {
      [Op.or]: [
        { blocker_id: userId1, blocked_id: userId2 },
        { blocker_id: userId2, blocked_id: userId1 },
      ],
    },
    attributes: ['block_id'],
    ...options,
  });
  return !!block;
};

/**
 * Đếm số bạn bè của user
 * @returns {Promise<number>}
 */
const getFriendCount = (userId) => Friendship.count({
  where: {
    [Op.or]: [{ user_id_1: userId }, { user_id_2: userId }],
  },
});

/**
 * Lấy danh sách ID bạn bè của user
 * @returns {Promise<string[]>}
 */
const getFriendIds = async (userId, { transaction } = {}) => {
  const friendships = await Friendship.findAll({
    where: {
      [Op.or]: [{ user_id_1: userId }, { user_id_2: userId }],
    },
    attributes: ['user_id_1', 'user_id_2'],
    raw: true,
    transaction,
  });
  return friendships.map((f) => (f.user_id_1 === userId ? f.user_id_2 : f.user_id_1));
};

/**
 * Lấy danh sách ID user có quan hệ chặn với userId (cả 2 chiều:
 * người mình chặn + người chặn mình)
 * @returns {Promise<string[]>}
 */
const getBlockedUserIds = async (userId, options = {}) => {
  const blocks = await UserBlock.findAll({
    where: {
      [Op.or]: [{ blocker_id: userId }, { blocked_id: userId }],
    },
    attributes: ['blocker_id', 'blocked_id'],
    raw: true,
    ...options,
  });
  const ids = blocks.map((b) => (b.blocker_id === userId ? b.blocked_id : b.blocker_id));
  return [...new Set(ids)];
};

/**
 * Escape ký tự đặc biệt cho câu LIKE/ILIKE (%, _, \)
 */
const escapeLike = (value) => String(value).replace(/[\\%_]/g, (char) => `\\${char}`);

/**
 * Format user cơ bản
 */
const formatUser = (user, withBio = false) => {
  if (!user) return null;
  const result = {
    user_id: user.user_id,
    full_name: user.full_name,
    avatar_url: user.avatar_url,
  };
  if (withBio) result.bio = user.bio;
  return result;
};

module.exports = {
  withUserPair,
  readRelationship,
  USER_BASIC_ATTRIBUTES,
  USER_CARD_ATTRIBUTES,
  friendshipPairWhere,
  findFriendship,
  areFriends,
  isBlocked,
  isBlockedEither,
  getFriendCount,
  getFriendIds,
  getBlockedUserIds,
  escapeLike,
  formatUser,
};
