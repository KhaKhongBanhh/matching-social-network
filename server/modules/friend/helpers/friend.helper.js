const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');

const { Friendship, UserBlock } = models;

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
const getFriendIds = async (userId) => {
  const friendships = await Friendship.findAll({
    where: {
      [Op.or]: [{ user_id_1: userId }, { user_id_2: userId }],
    },
    attributes: ['user_id_1', 'user_id_2'],
    raw: true,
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
