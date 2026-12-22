const { Op, fn, col, literal } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const {
  getFriendIds,
  getBlockedUserIds,
  areFriends,
  USER_BASIC_ATTRIBUTES,
  USER_CARD_ATTRIBUTES,
  escapeLike,
} = require('../../friend/helpers/friend.helper');
const {
  buildVisiblePostWhere,
  getViewerContext,
  enrichPosts,
  POST_INCLUDES,
} = require('../../content/helpers/content.helper');

const {
  User, Account, Post, PostMedia, Hashtag, SearchLog,
  Friendship, FriendRequest,
} = models;

function userSearchWhere(query, viewerId, blockedIds) {
  const pattern = `%${escapeLike(query)}%`;
  return {
    [Op.or]: [
      { full_name: { [Op.iLike]: pattern } },
      { '$account.username$': { [Op.iLike]: pattern } },
    ],
    user_id: { [Op.ne]: viewerId, [Op.notIn]: blockedIds },
    '$account.is_active$': true,
    '$account.role$': 'USER',
  };
}

function userSearchIdentity(user) {
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    username: user.account?.username ?? null,
    avatar_url: user.avatar_url,
  };
}

class SearchService {
  static async suggestUsers(query, viewerId) {
    const term = query.trim();
    if (Array.from(term).length < 2) return [];
    const blockedIds = await getBlockedUserIds(viewerId);
    const users = await User.findAll({
      where: userSearchWhere(term, viewerId, blockedIds),
      include: [{ model: Account, as: 'account', attributes: ['username'] }],
      attributes: ['user_id', 'full_name', 'avatar_url'],
      order: [['full_name', 'ASC'], ['user_id', 'ASC']],
      limit: 5,
      subQuery: false,
    });
    return users.map(userSearchIdentity);
  }

  /**
   * Tìm kiếm người dùng
   * GET /api/v1/search/users?q=john&page=1&limit=20
   */
  static async searchUsers(queryStr, currentUserId, { page, limit, offset }) {
    const [friendIds, blockedIds] = await Promise.all([
      getFriendIds(currentUserId),
      getBlockedUserIds(currentUserId),
    ]);

    const { count, rows } = await User.findAndCountAll({
      where: userSearchWhere(queryStr, currentUserId, blockedIds),
      include: [{
        model: Account,
        as: 'account',
        attributes: ['username', 'is_active'],
      }],
      // Search cards expose basic identity only; profile reads enforce bio visibility.
      attributes: ['user_id', 'full_name', 'avatar_url'],
      limit,
      offset,
      order: [['full_name', 'ASC'], ['user_id', 'ASC']],
      subQuery: false,
    });

    // Enrich mỗi user với mutual friends count và friendship status
    const friendIdSet = new Set(friendIds);
    const items = await Promise.all(rows.map(async (user) => {
      const isFriend = friendIdSet.has(user.user_id);
      let mutualCount = 0;
      let friendshipStatus = null;

      if (isFriend) {
        friendshipStatus = 'ACCEPTED';
      } else {
        // Kiểm tra pending request
        const request = await FriendRequest.findOne({
          where: {
            [Op.or]: [
              { sender_id: currentUserId, receiver_id: user.user_id },
              { sender_id: user.user_id, receiver_id: currentUserId },
            ],
            status: 'PENDING',
          },
          attributes: ['sender_id'],
        });
        if (request) {
          friendshipStatus = request.sender_id === currentUserId ? 'PENDING_SENT' : 'PENDING_RECEIVED';
        }
      }

      // Tính mutual friends
      try {
        const targetFriendIds = await getFriendIds(user.user_id);
        mutualCount = targetFriendIds.filter((id) => friendIdSet.has(id)).length;
      } catch (e) {
        // Fallback
      }

      return {
        ...userSearchIdentity(user),
        mutual_friends_count: mutualCount,
        is_friend: isFriend,
        friendship_status: friendshipStatus,
      };
    }));

    // Sắp xếp: bạn bè trước → mutual friends nhiều → alphabet
    items.sort((a, b) => {
      if (a.is_friend !== b.is_friend) return a.is_friend ? -1 : 1;
      if (a.mutual_friends_count !== b.mutual_friends_count) return b.mutual_friends_count - a.mutual_friends_count;
      return (a.full_name || '').localeCompare(b.full_name || '');
    });

    const totalPages = Math.ceil(count / limit);
    return {
      items,
      meta: {
        current_page: page,
        per_page: limit,
        total_items: count,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    };
  }

  /**
   * Tìm kiếm bài viết
   * GET /api/v1/search/posts?q=nodejs&page=1&limit=10
   */
  static async searchPosts(queryStr, currentUserId, { page, limit, offset }) {
    const safeQuery = escapeLike(queryStr);
    const { friendIds, blockedIds } = await getViewerContext(currentUserId);

    // Visibility filter
    const visibilityOr = [
      { visibility: 'PUBLIC' },
      { user_id: currentUserId },
    ];
    if (friendIds.length) {
      visibilityOr.push({ visibility: 'FRIENDS', user_id: { [Op.in]: friendIds } });
    }

    const whereConditions = {
      is_deleted: false,
      content: { [Op.iLike]: `%${safeQuery}%` },
      [Op.or]: visibilityOr,
    };

    if (blockedIds.length) {
      whereConditions.user_id = { [Op.notIn]: blockedIds };
    }

    const { count, rows: postIds } = await Post.findAndCountAll({
      where: whereConditions,
      attributes: ['post_id'],
      order: [['createdAt', 'DESC'], ['post_id', 'DESC']],
      limit,
      offset,
      raw: true,
    });

    // Fetch full posts
    let items = [];
    if (postIds.length) {
      const posts = await Post.findAll({
        where: { post_id: { [Op.in]: postIds.map((p) => p.post_id) } },
        include: POST_INCLUDES(),
        order: [['createdAt', 'DESC'], ['post_id', 'DESC']],
      });
      items = await enrichPosts(posts, currentUserId);
    }

    const totalPages = Math.ceil(count / limit);
    return {
      items,
      meta: {
        current_page: page,
        per_page: limit,
        total_items: count,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    };
  }

  /**
   * Tìm kiếm hashtag
   * GET /api/v1/search/hashtags?q=nodejs&limit=10
   */
  static async searchHashtags(queryStr, { limit }) {
    const safeQuery = escapeLike(queryStr);

    const hashtags = await Hashtag.findAll({
      where: {
        name: { [Op.iLike]: `%${safeQuery}%` },
      },
      order: [['post_count', 'DESC']],
      limit,
      attributes: ['hashtag_id', 'name', 'post_count'],
    });

    return hashtags.map((h) => ({
      hashtag_id: h.hashtag_id,
      name: h.name,
      post_count: h.post_count,
    }));
  }

  /**
   * Tìm kiếm tổng hợp
   * GET /api/v1/search?q=john&type=all&limit=5
   */
  static async searchAll(queryStr, currentUserId, type, { page, limit, offset }) {
    const smallPagination = { page: 1, limit: Math.min(limit, 5), offset: 0 };

    if (type === 'users') {
      const result = await SearchService.searchUsers(queryStr, currentUserId, { page, limit, offset });
      return { users: result.items, meta: result.meta };
    }

    if (type === 'posts') {
      const result = await SearchService.searchPosts(queryStr, currentUserId, { page, limit, offset });
      return { posts: result.items, meta: result.meta };
    }

    if (type === 'hashtags') {
      const hashtags = await SearchService.searchHashtags(queryStr, { limit });
      return { hashtags };
    }

    // type=all: song song cả 3
    const [users, posts, hashtags] = await Promise.all([
      SearchService.searchUsers(queryStr, currentUserId, smallPagination),
      SearchService.searchPosts(queryStr, currentUserId, smallPagination),
      SearchService.searchHashtags(queryStr, { limit: Math.min(limit, 5) }),
    ]);

    return {
      users: users.items,
      posts: posts.items,
      hashtags,
    };
  }

  /**
   * Lưu lịch sử tìm kiếm (fire-and-forget)
   */
  static saveSearchLog(userId, queryStr, resultCount) {
    setImmediate(async () => {
      try {
        await SearchLog.create({
          user_id: userId,
          query: queryStr,
          result_count: resultCount,
        });
      } catch (error) {
        console.error('Failed to save search log:', error.message);
      }
    });
  }

  /**
   * Lấy lịch sử tìm kiếm gần đây
   * GET /api/v1/search/history?limit=10
   */
  static async getSearchHistory(userId, { limit }) {
    const logs = await SearchLog.findAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
      limit: Math.min(limit || 10, 50),
      attributes: ['log_id', 'query', 'result_count', 'created_at'],
    });

    return logs.map((log) => ({
      log_id: log.log_id,
      query: log.query,
      result_count: log.result_count,
      created_at: log.createdAt,
    }));
  }

  /**
   * Xóa tất cả lịch sử tìm kiếm
   * DELETE /api/v1/search/history
   */
  static async clearSearchHistory(userId) {
    const deleted = await SearchLog.destroy({ where: { user_id: userId } });
    return { deleted_count: deleted };
  }

  /**
   * Xóa 1 lịch sử tìm kiếm
   * DELETE /api/v1/search/history/:logId
   */
  static async deleteSearchLog(logId, userId) {
    const log = await SearchLog.findOne({ where: { log_id: logId, user_id: userId } });
    if (!log) {
      throw require('../../../utils/ApiError').notFound('Lịch sử tìm kiếm không tồn tại');
    }
    await log.destroy();
    return { deleted: true };
  }
}

module.exports = SearchService;
