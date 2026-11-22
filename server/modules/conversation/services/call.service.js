const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { requireMembership, getConversationOrThrow } = require('../helpers/conversation.helper');
const { withAccess } = require('../helpers/conversationAccess');
const { USER_BASIC_ATTRIBUTES } = require('../../friend/helpers/friend.helper');

const {
  Conversation, ConversationMember, CallLog, CallParticipant, User,
} = models;

class CallService {
  /**
   * Tạo call log
   * POST /api/v1/conversations/:id/calls
   */
  static async createCall(conversationId, userId, body) {
    await requireMembership(conversationId, userId);
    const conversation = await getConversationOrThrow(conversationId);

    const { type, participant_ids } = body;

    // Kiểm tra tất cả participants là member của conversation
    const members = await ConversationMember.findAll({
      where: { conversation_id: conversationId },
      attributes: ['user_id'],
      raw: true,
    });
    const memberIds = members.map((m) => m.user_id);

    const invalidIds = participant_ids.filter((id) => !memberIds.includes(id));
    if (invalidIds.length) {
      throw ApiError.badRequest('Một số người dùng không phải thành viên của conversation');
    }

    const create = async transaction => {
      const callLog = await CallLog.create({
        conversation_id: conversationId,
        caller_id: userId,
        type,
        status: 'MISSED', // Mặc định, sẽ cập nhật khi có người trả lời
      }, { transaction });

      const participants = [
        { call_id: callLog.call_id, user_id: userId, joined_at: new Date() },
        ...participant_ids.map((id) => ({
          call_id: callLog.call_id,
          user_id: id,
          joined_at: null,
        })),
      ];

      await CallParticipant.bulkCreate(participants, { transaction });

      return callLog;
    };
    const callLog = conversation.dating_match_id
      ? await withAccess(conversationId, userId, create)
      : await sequelize.transaction(create);

    // Emit socket event incoming_call
    try {
      const { getIO } = require('../../../sockets');
      const callerInfo = await User.findByPk(userId, { attributes: USER_BASIC_ATTRIBUTES });
      for (const pid of participant_ids) {
        getIO().to(`user:${pid}`).emit('incoming_call', {
          call_id: callLog.call_id,
          conversation_id: conversationId,
          type,
          caller: callerInfo ? {
            user_id: callerInfo.user_id,
            full_name: callerInfo.full_name,
            avatar_url: callerInfo.avatar_url,
          } : null,
        });
      }
    } catch (e) {
      // Socket chưa sẵn sàng
    }

    return {
      call_id: callLog.call_id,
      conversation_id: conversationId,
      type,
      status: callLog.status,
      caller_id: userId,
      created_at: callLog.createdAt,
    };
  }

  /**
   * Cập nhật call status
   * PUT /api/v1/calls/:callId
   */
  static async updateCall(callId, userId, body) {
    const callLog = await CallLog.findByPk(callId);
    if (!callLog) throw ApiError.notFound('Call log không tồn tại');

    // Kiểm tra user là participant
    const participant = await CallParticipant.findOne({
      where: { call_id: callId, user_id: userId },
    });
    if (!participant) throw ApiError.forbidden('Bạn không phải người tham gia cuộc gọi này');

    const updateData = { status: body.status };
    if (body.started_at) updateData.started_at = body.started_at;
    if (body.status === 'ANSWERED' && !callLog.started_at) {
      updateData.started_at = new Date();
    }

    await callLog.update(updateData);

    // Cập nhật joined_at cho participant nếu ANSWERED
    if (body.status === 'ANSWERED') {
      await participant.update({ joined_at: participant.joined_at || new Date() });
    }

    return {
      call_id: callLog.call_id,
      status: callLog.status,
      started_at: callLog.started_at,
    };
  }

  /**
   * Kết thúc call
   * PUT /api/v1/calls/:callId/end
   */
  static async endCall(callId, userId) {
    const callLog = await CallLog.findByPk(callId);
    if (!callLog) throw ApiError.notFound('Call log không tồn tại');

    const participant = await CallParticipant.findOne({
      where: { call_id: callId, user_id: userId },
    });
    if (!participant) throw ApiError.forbidden('Bạn không phải người tham gia cuộc gọi này');

    const now = new Date();
    let durationSeconds = 0;
    if (callLog.started_at) {
      durationSeconds = Math.floor((now - new Date(callLog.started_at)) / 1000);
    }

    await callLog.update({
      status: 'ENDED',
      ended_at: now,
      duration_seconds: durationSeconds,
    });

    // Cập nhật left_at cho tất cả participants chưa rời
    await CallParticipant.update(
      { left_at: now },
      { where: { call_id: callId, left_at: null } },
    );

    return {
      call_id: callLog.call_id,
      status: 'ENDED',
      ended_at: now,
      duration_seconds: durationSeconds,
    };
  }

  /**
   * Lịch sử cuộc gọi của conversation
   * GET /api/v1/conversations/:id/calls?page=1&limit=20
   */
  static async getCallHistory(conversationId, userId, { page, limit, offset }) {
    await requireMembership(conversationId, userId);

    const { count, rows } = await CallLog.findAndCountAll({
      where: { conversation_id: conversationId },
      include: [
        { model: User, as: 'caller', attributes: USER_BASIC_ATTRIBUTES },
        {
          model: CallParticipant,
          as: 'participants',
          include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }],
        },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    const items = rows.map((call) => ({
      call_id: call.call_id,
      type: call.type,
      status: call.status,
      duration_seconds: call.duration_seconds,
      caller: call.caller ? {
        user_id: call.caller.user_id,
        full_name: call.caller.full_name,
        avatar_url: call.caller.avatar_url,
      } : null,
      participants: (call.participants || []).map((p) => ({
        user_id: p.user_id,
        full_name: p.user ? p.user.full_name : null,
        avatar_url: p.user ? p.user.avatar_url : null,
        joined_at: p.joined_at,
        left_at: p.left_at,
      })),
      started_at: call.started_at,
      ended_at: call.ended_at,
      created_at: call.createdAt,
    }));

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
}

module.exports = CallService;
