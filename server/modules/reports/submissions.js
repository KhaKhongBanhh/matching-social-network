const { Op } = require('sequelize');
const { models: m } = require('../../utils/modelRegistry');
const ApiError = require('../../utils/ApiError');
const { withSessionLock } = require('../account/services/refreshSession.service');
const { currentIdentity } = require('../account/services/accessPolicy');
const { canViewPost } = require('../content/helpers/content.helper');
const { isBlockedEither } = require('../friend/helpers/friend.helper');
const { requireActiveProfile } = require('../dating/helpers/dating.helper');

const missing = () => ApiError.notFound('Không tìm thấy đối tượng báo cáo.');

// Serialize duplicate checks on the submitting account, including requests from other processes.
function withOwner(identity, work) {
  return withSessionLock(identity.accountId, async (account, transaction) => {
    if (!account || !await currentIdentity(identity, transaction)) throw ApiError.unauthorized();
    const owner = await m.User.findOne({ where: { account_id: identity.accountId, user_id: identity.userId },
      attributes: ['user_id'], transaction });
    if (!owner) throw ApiError.forbidden();
    return work(transaction);
  });
}

// Only the server derives reported_id. A USER target uses the public user_id.
async function targetOwner(type, id, transaction, viewer = null) {
  const options = { transaction };
  let uid;
  if (type === 'USER') uid = id;
  else if (type === 'DATING_PROFILE') {
    const profile = await m.DatingProfile.findByPk(id, options);
    if (!profile) throw missing();
    uid = profile.user_id;
    if (viewer) {
      await requireActiveProfile(viewer, options);
      try { await requireActiveProfile(uid, options); }
      catch (err) {
        if ([403, 404].includes(err.statusCode)) throw missing();
        throw err;
      }
    }
  } else if (type === 'POST' || type === 'COMMENT') {
    const comment = type === 'COMMENT' ? await m.Comment.findByPk(id, options) : null;
    if (type === 'COMMENT' && !comment) throw missing();
    const post = await m.Post.findByPk(comment ? comment.post_id : id, options);
    if (!post || (viewer && !await canViewPost(post, viewer, options))) throw missing();
    if (comment?.parent_comment_id && !await m.Comment.findOne({ where: {
      comment_id: comment.parent_comment_id, post_id: post.post_id }, transaction })) throw missing();
    uid = comment ? comment.user_id : post.user_id;
  } else throw missing();
  if (viewer && uid === viewer) throw ApiError.forbidden('Không thể tự báo cáo.');
  if (viewer && await isBlockedEither(viewer, uid, options)) throw missing();
  const user = await m.User.findByPk(uid, { attributes: ['user_id', 'account_id'],
    include: [{ model: m.Account, as: 'account', required: true, attributes: [],
      where: { role: 'USER', ...(viewer && { is_active: true }) } }], transaction });
  if (!user) throw missing();
  return user;
}

function submitReport(identity, input) {
  return withOwner(identity, async transaction => {
    const category = await m.ReportCategory.findByPk(input.category_id, { transaction, lock: transaction.LOCK.SHARE });
    if (!category) throw ApiError.badRequest('Danh mục báo cáo không hợp lệ.');
    const user = await targetOwner(input.content_type, input.content_id, transaction, identity.userId);
    const duplicate = await m.UserReport.findOne({ where: {
      reporter_id: identity.userId, content_type: input.content_type, content_id: input.content_id,
      status: { [Op.in]: ['PENDING', 'REVIEWED'] },
    }, attributes: ['report_id'], transaction });
    if (duplicate) throw ApiError.conflict('Bạn đã có báo cáo đang được xử lý cho đối tượng này.');
    const row = await m.UserReport.create({ ...input, reporter_id: identity.userId, reported_id: user.user_id }, { transaction });
    return { report_id: row.report_id, status: row.status };
  });
}

const effective = action => !action.reversed_at && (!action.expires_at || action.expires_at > new Date());

async function createAppeal(userId, action, reason, transaction) {
  if (!effective(action)) throw ApiError.conflict('Quyết định không còn hiệu lực.');
  const existing = await m.AppealRequest.findOne({ where: { action_id: action.action_id }, transaction });
  if (existing) throw ApiError.conflict('Quyết định đã được khiếu nại.');
  const row = await m.AppealRequest.create({ user_id: userId, action_id: action.action_id,
    report_id: action.report_id, reason }, { transaction });
  return { appeal_id: row.appeal_id, status: row.status };
}

function submitAppeal(identity, { actionId, reason }) {
  return withOwner(identity, async transaction => {
    const action = await m.ModerationAction.findOne({ where: {
      action_id: actionId, subject_account_id: identity.accountId,
    }, transaction, lock: transaction.LOCK.UPDATE });
    if (!action) throw ApiError.notFound('Không tìm thấy quyết định.');
    return createAppeal(identity.userId, action, reason, transaction);
  });
}

module.exports = { submitReport, submitAppeal, createAppeal, targetOwner, effective };
