const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const NotificationService = require('../../notification/services/notification.service');
const {
  USER_BASIC_ATTRIBUTES,
  USER_CARD_ATTRIBUTES,
  friendshipPairWhere,
  findFriendship,
  areFriends,
  isBlockedEither,
  escapeLike,
  formatUser,
} = require('../helpers/friend.helper');

const { User, UserProfile, FriendRequest, Friendship, UserBlock } = models;

/**
 * Format friend_request trả về client
 */
const formatRequest = (request) => ({
  request_id: request.request_id,
  sender_id: request.sender_id,
  receiver_id: request.receiver_id,
  status: request.status,
  message: request.message,
  created_at: request.createdAt,
  updated_at: request.updatedAt,
});

/**
 * Điều kiện where cho các friend_request giữa 2 user (cả 2 chiều)
 */
const requestPairWhere = (userId1, userId2) => ({
  [Op.or]: [
    { sender_id: userId1, receiver_id: userId2 },
    { sender_id: userId2, receiver_id: userId1 },
  ],
});

class FriendService {
  // ==========================================================
  // LỜI MỜI KẾT BẠN
  // ==========================================================

  /**
   * Gửi lời mời kết bạn
   */
  static async sendRequest(senderId, receiverId, message) {
    // 1. Không tự gửi cho mình
    if (senderId === receiverId) {
      throw ApiError.badRequest('Không thể kết bạn với chính mình');
    }

    // 2. Receiver phải tồn tại
    const receiver = await User.findByPk(receiverId, { attributes: ['user_id'] });
    if (!receiver) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }

    // 3. Block check 2 chiều
    if (await isBlockedEither(senderId, receiverId)) {
      throw ApiError.badRequest('Không thể gửi lời mời kết bạn');
    }

    // 4. Đã là bạn bè chưa
    if (await areFriends(senderId, receiverId)) {
      throw ApiError.conflict('Hai bạn đã là bạn bè');
    }

    // 5. Đã có lời mời PENDING chưa (cả 2 chiều)
    const existingRequest = await FriendRequest.findOne({
      where: { status: 'PENDING', ...requestPairWhere(senderId, receiverId) },
    });
    if (existingRequest) {
      if (existingRequest.sender_id === receiverId) {
        throw ApiError.conflict('Người này đã gửi lời mời cho bạn, hãy chấp nhận lời mời');
      }
      throw ApiError.conflict('Lời mời kết bạn đã được gửi trước đó');
    }

    // 6. Tạo friend_request
    const request = await FriendRequest.create({
      sender_id: senderId,
      receiver_id: receiverId,
      status: 'PENDING',
      message: message || null,
    });

    // 7. Thông báo cho receiver
    NotificationService.notify({
      recipientId: receiverId,
      senderId,
      type: 'FRIEND_REQUEST',
      title: '{sender} đã gửi cho bạn lời mời kết bạn',
      body: request.message,
      data: { request_id: request.request_id },
    });

    return formatRequest(request);
  }

  /**
   * Tìm lời mời PENDING và kiểm tra quyền thao tác
   * @param {'sender'|'receiver'} role - Vai trò bắt buộc của user hiện tại
   */
  static async _getPendingRequestFor(requestId, userId, role) {
    const request = await FriendRequest.findByPk(requestId);
    if (!request) {
      throw ApiError.notFound('Không tìm thấy lời mời kết bạn');
    }

    const ownerId = role === 'sender' ? request.sender_id : request.receiver_id;
    if (ownerId !== userId) {
      throw ApiError.forbidden('Bạn không có quyền thao tác');
    }

    if (request.status !== 'PENDING') {
      throw ApiError.badRequest('Lời mời kết bạn đã được xử lý trước đó');
    }

    return request;
  }

  /**
   * Chấp nhận lời mời kết bạn
   */
  static async acceptRequest(requestId, userId) {
    const request = await FriendService._getPendingRequestFor(requestId, userId, 'receiver');

    if (await isBlockedEither(request.sender_id, request.receiver_id)) {
      throw ApiError.badRequest('Không thể chấp nhận lời mời kết bạn');
    }

    const friendship = await sequelize.transaction(async (transaction) => {
      await request.update({ status: 'ACCEPTED' }, { transaction });

      // Tránh tạo trùng nếu friendship đã tồn tại
      const existing = await findFriendship(request.sender_id, request.receiver_id, { transaction });
      if (existing) return existing;

      // Luôn lưu user_id nhỏ hơn ở user_id_1 để dễ query
      const [id1, id2] = [request.sender_id, request.receiver_id].sort();
      return Friendship.create({ user_id_1: id1, user_id_2: id2 }, { transaction });
    });

    // Thông báo cho người gửi lời mời
    NotificationService.notify({
      recipientId: request.sender_id,
      senderId: userId,
      type: 'FRIEND_ACCEPT',
      title: '{sender} đã chấp nhận lời mời kết bạn của bạn',
      data: { friendship_id: friendship.friendship_id, request_id: request.request_id },
    });

    return {
      friendship_id: friendship.friendship_id,
      user_id_1: friendship.user_id_1,
      user_id_2: friendship.user_id_2,
      created_at: friendship.createdAt,
    };
  }

  /**
   * Từ chối lời mời kết bạn (không tạo notification)
   */
  static async rejectRequest(requestId, userId) {
    const request = await FriendService._getPendingRequestFor(requestId, userId, 'receiver');
    await request.update({ status: 'REJECTED' });
    return formatRequest(request);
  }

  /**
   * Hủy lời mời đã gửi
   */
  static async cancelRequest(requestId, userId) {
    const request = await FriendService._getPendingRequestFor(requestId, userId, 'sender');
    await request.update({ status: 'CANCELLED' });
    return formatRequest(request);
  }

  /**
   * Danh sách lời mời kết bạn đã nhận (PENDING)
   */
  static async getReceivedRequests(userId, { page, limit, offset }) {
    const { rows, count } = await FriendRequest.findAndCountAll({
      where: { receiver_id: userId, status: 'PENDING' },
      include: [{ model: User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES }],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map((r) => ({
        request_id: r.request_id,
        sender: formatUser(r.sender),
        message: r.message,
        created_at: r.createdAt,
      })),
      meta: getPaginationMeta(page, limit, count),
    };
  }

  /**
   * Danh sách lời mời kết bạn đã gửi (PENDING)
   */
  static async getSentRequests(userId, { page, limit, offset }) {
    const { rows, count } = await FriendRequest.findAndCountAll({
      where: { sender_id: userId, status: 'PENDING' },
      include: [{ model: User, as: 'receiver', attributes: USER_BASIC_ATTRIBUTES }],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map((r) => ({
        request_id: r.request_id,
        receiver: formatUser(r.receiver),
        message: r.message,
        created_at: r.createdAt,
      })),
      meta: getPaginationMeta(page, limit, count),
    };
  }

  // ==========================================================
  // DANH SÁCH BẠN BÈ
  // ==========================================================

  /**
   * Lấy danh sách bạn bè của 1 user (dùng chung cho "của mình" và "của user khác")
   * @param {string} targetUserId
   * @param {object} options - { page, limit, offset, search, sort: 'recent'|'name' }
   */
  static async _listFriendsOf(targetUserId, { page, limit, offset, search, sort }) {
    // 1. Lấy toàn bộ friendships (chỉ các cột cần thiết), mới nhất trước
    const friendships = await Friendship.findAll({
      where: { [Op.or]: [{ user_id_1: targetUserId }, { user_id_2: targetUserId }] },
      attributes: ['friendship_id', 'user_id_1', 'user_id_2', 'createdAt'],
      order: [['createdAt', 'DESC']],
    });

    const friendshipByFriendId = new Map();
    const orderedFriendIds = [];
    for (const f of friendships) {
      const friendId = f.user_id_1 === targetUserId ? f.user_id_2 : f.user_id_1;
      friendshipByFriendId.set(friendId, f);
      orderedFriendIds.push(friendId);
    }

    if (orderedFriendIds.length === 0) {
      return { items: [], meta: getPaginationMeta(page, limit, 0) };
    }

    const userWhere = { user_id: { [Op.in]: orderedFriendIds } };
    const keyword = search ? String(search).trim() : '';
    if (keyword) {
      userWhere.full_name = { [Op.iLike]: `%${escapeLike(keyword)}%` };
    }

    const toItem = (user) => {
      const f = friendshipByFriendId.get(user.user_id);
      return {
        friendship_id: f.friendship_id,
        friend: formatUser(user, true),
        created_at: f.createdAt,
      };
    };

    // 2a. Sắp xếp theo tên: phân trang trực tiếp trên bảng users
    if (sort === 'name') {
      const { rows, count } = await User.findAndCountAll({
        where: userWhere,
        attributes: USER_CARD_ATTRIBUTES,
        order: [['full_name', 'ASC'], ['user_id', 'ASC']],
        limit,
        offset,
      });
      return { items: rows.map(toItem), meta: getPaginationMeta(page, limit, count) };
    }

    // 2b. Sắp xếp theo thời gian kết bạn (mặc định)
    let filteredIds = orderedFriendIds;
    if (keyword) {
      const matched = await User.findAll({ where: userWhere, attributes: ['user_id'], raw: true });
      const matchedSet = new Set(matched.map((u) => u.user_id));
      filteredIds = orderedFriendIds.filter((id) => matchedSet.has(id));
    }

    const pageIds = filteredIds.slice(offset, offset + limit);
    const users = pageIds.length
      ? await User.findAll({ where: { user_id: { [Op.in]: pageIds } }, attributes: USER_CARD_ATTRIBUTES })
      : [];
    const userMap = new Map(users.map((u) => [u.user_id, u]));

    return {
      items: pageIds.map((id) => userMap.get(id)).filter(Boolean).map(toItem),
      meta: getPaginationMeta(page, limit, filteredIds.length),
    };
  }

  /**
   * Danh sách bạn bè của mình
   */
  static async getMyFriends(userId, options) {
    return FriendService._listFriendsOf(userId, options);
  }

  /**
   * Danh sách bạn bè của user khác (có kiểm tra privacy + block)
   */
  static async getUserFriends(viewerId, targetUserId, options) {
    if (viewerId === targetUserId) {
      return FriendService._listFriendsOf(targetUserId, options);
    }

    const target = await User.findByPk(targetUserId, {
      attributes: ['user_id'],
      include: [{ model: UserProfile, as: 'profile', attributes: ['privacy_level'] }],
    });
    if (!target || (await isBlockedEither(viewerId, targetUserId))) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }

    const privacyLevel = target.profile ? target.profile.privacy_level : 'PUBLIC';

    if (privacyLevel === 'PRIVATE') {
      throw ApiError.forbidden('Người dùng này đã ẩn danh sách bạn bè');
    }

    if (privacyLevel === 'FRIENDS' && !(await areFriends(viewerId, targetUserId))) {
      throw ApiError.forbidden('Chỉ bạn bè mới xem được danh sách bạn bè của người dùng này');
    }

    return FriendService._listFriendsOf(targetUserId, options);
  }

  /**
   * Hủy kết bạn (hard delete friendship)
   */
  static async unfriend(friendshipId, userId) {
    const friendship = await Friendship.findByPk(friendshipId);
    if (!friendship) {
      throw ApiError.notFound('Không tìm thấy quan hệ bạn bè');
    }

    if (friendship.user_id_1 !== userId && friendship.user_id_2 !== userId) {
      throw ApiError.forbidden('Bạn không có quyền thao tác');
    }

    const friendId = friendship.user_id_1 === userId ? friendship.user_id_2 : friendship.user_id_1;
    await friendship.destroy();

    return { friendship_id: friendshipId, friend_id: friendId };
  }

  /**
   * Trạng thái quan hệ giữa mình và 1 user khác
   * (hỗ trợ frontend hiển thị nút Kết bạn / Hủy lời mời / Chấp nhận / Bạn bè)
   */
  static async getFriendshipStatus(userId, targetUserId) {
    if (userId === targetUserId) {
      return { status: 'SELF' };
    }

    const target = await User.findByPk(targetUserId, { attributes: ['user_id'] });
    if (!target) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }

    const [myBlock, theirBlock] = await Promise.all([
      UserBlock.findOne({ where: { blocker_id: userId, blocked_id: targetUserId }, attributes: ['block_id'] }),
      UserBlock.findOne({ where: { blocker_id: targetUserId, blocked_id: userId }, attributes: ['block_id'] }),
    ]);
    if (myBlock) return { status: 'BLOCKED', block_id: myBlock.block_id };
    if (theirBlock) throw ApiError.notFound('Không tìm thấy người dùng');

    const friendship = await findFriendship(userId, targetUserId, { attributes: ['friendship_id'] });
    if (friendship) return { status: 'FRIENDS', friendship_id: friendship.friendship_id };

    const pending = await FriendRequest.findOne({
      where: { status: 'PENDING', ...requestPairWhere(userId, targetUserId) },
      attributes: ['request_id', 'sender_id'],
    });
    if (pending) {
      return {
        status: pending.sender_id === userId ? 'REQUEST_SENT' : 'REQUEST_RECEIVED',
        request_id: pending.request_id,
      };
    }

    return { status: 'NONE' };
  }

  // ==========================================================
  // CHẶN NGƯỜI DÙNG
  // ==========================================================

  /**
   * Chặn người dùng: tự động hủy friendship + cancel các lời mời PENDING
   */
  static async blockUser(userId, blockedId) {
    if (userId === blockedId) {
      throw ApiError.badRequest('Không thể tự chặn chính mình');
    }

    const target = await User.findByPk(blockedId, { attributes: ['user_id'] });
    if (!target) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }

    const existing = await UserBlock.findOne({
      where: { blocker_id: userId, blocked_id: blockedId },
    });
    if (existing) {
      throw ApiError.conflict('Đã chặn người dùng này trước đó');
    }

    const block = await sequelize.transaction(async (transaction) => {
      const created = await UserBlock.create({ blocker_id: userId, blocked_id: blockedId }, { transaction });

      // Tự động xóa friendship nếu đang là bạn bè
      await Friendship.destroy({ where: friendshipPairWhere(userId, blockedId), transaction });

      // Tự động hủy friend_request PENDING (cả 2 chiều)
      await FriendRequest.update(
        { status: 'CANCELLED' },
        { where: { status: 'PENDING', ...requestPairWhere(userId, blockedId) }, transaction },
      );

      return created;
    });

    return {
      block_id: block.block_id,
      blocker_id: block.blocker_id,
      blocked_id: block.blocked_id,
      created_at: block.createdAt,
    };
  }

  /**
   * Bỏ chặn người dùng (hard delete)
   */
  static async unblockUser(userId, blockedId) {
    const block = await UserBlock.findOne({
      where: { blocker_id: userId, blocked_id: blockedId },
    });
    if (!block) {
      throw ApiError.notFound('Bạn chưa chặn người dùng này');
    }

    await block.destroy();
    return { blocked_id: blockedId };
  }

  /**
   * Danh sách người mình đã chặn
   */
  static async getBlockedUsers(userId, { page, limit, offset }) {
    const { rows, count } = await UserBlock.findAndCountAll({
      where: { blocker_id: userId },
      include: [{ model: User, as: 'blocked', attributes: USER_BASIC_ATTRIBUTES }],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map((b) => ({
        block_id: b.block_id,
        blocked_user: formatUser(b.blocked),
        created_at: b.createdAt,
      })),
      meta: getPaginationMeta(page, limit, count),
    };
  }
}

module.exports = FriendService;
