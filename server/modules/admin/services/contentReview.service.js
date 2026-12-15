const { QueryTypes, Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { removedIds } = require('../../content/helpers/removalScope');
const { publishPostReactionChange } = require('../../content/helpers/postReactionEvents');
const { withdrawPostEvidence } = require('../../ai_data/services/matchingSocialEvidence.service');
const { requirePermission } = require('../../account/services/accessPolicy');
const { audit, notifyDecision, inTransaction } = require('./moderation.service');

const missing = () => ApiError.notFound('Nội dung không tồn tại hoặc đã bị xóa.');

// SQL identifiers come from the two registered routes. All client values are bound.
async function review(type, filters, id = null) {
  const post = type === 'POST';
  const key = post ? 'p.post_id' : 'c.comment_id';
  const item = post ? 'p' : 'c';
  const source = post ? 'content.posts p' : `content.comments c
    JOIN content.posts p ON p.post_id = c.post_id
    LEFT JOIN content.comments parent ON parent.comment_id = c.parent_comment_id AND parent.post_id = c.post_id`;
  const parentHidden = post ? 'FALSE' : `p.post_id IN ${removedIds('POST')}
    OR c.parent_comment_id IN ${removedIds('COMMENT')}`;
  const details = id ? `, r.reason AS removal_reason, r.actor_account_id, r.created_at AS removed_at
    ${post ? `, COALESCE((SELECT json_agg(json_build_object('media_id', m.media_id, 'type', m.type,
       'url', m.url, 'order_index', m.order_index) ORDER BY m.order_index, m.media_id)
       FROM content.post_media m WHERE m.post_id = p.post_id), '[]'::json) AS media` : ''}` : '';
  const { q = '', author = '', status = 'ALL', from = null, to = null, page = 1, limit = 1, offset = 0 } = filters;
  const [result] = await sequelize.query(`WITH candidates AS (
    SELECT p.post_id, p.visibility, ${post ? '' : 'c.comment_id, c.parent_comment_id,'}
      ${item}.created_at, ${item}.updated_at, u.user_id, a.account_id, a.username, u.full_name,
      ${id ? item + '.content' : 'left(' + item + '.content, 240) AS preview'},
      r.action_id AS removal_action_id,
      CASE WHEN r.action_id IS NOT NULL THEN 'REMOVED'
           WHEN ${parentHidden} THEN 'HIDDEN' ELSE 'VISIBLE' END AS status
      ${details}
    FROM ${source}
      JOIN account.users u ON u.user_id = ${item}.user_id
      JOIN account.accounts a ON a.account_id = u.account_id
      LEFT JOIN account.moderation_actions r ON r.target_type = $type AND r.target_id = ${key}
        AND r.action = 'REMOVE' AND r.reversed_at IS NULL
    WHERE NOT p.is_deleted ${post ? '' : 'AND NOT c.is_deleted AND (c.parent_comment_id IS NULL OR NOT parent.is_deleted)'}
      AND (CAST($id AS text) IS NULL OR ${key} = $id)
      AND ($q = '' OR strpos(lower(${item}.content), lower($q)) > 0)
      AND ($author = '' OR u.user_id = $author OR a.account_id = $author
        OR strpos(lower(a.username), lower($author)) > 0 OR strpos(lower(u.full_name), lower($author)) > 0)
      AND (CAST($from AS date) IS NULL OR ${item}.created_at >= (CAST($from AS date)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
      AND (CAST($to AS date) IS NULL OR ${item}.created_at < ((CAST($to AS date)+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
    ), results AS (SELECT * FROM candidates WHERE $status = 'ALL' OR status = $status)
    SELECT (SELECT count(*) FROM results) AS total, COALESCE((SELECT json_agg(row_data) FROM (
      SELECT * FROM results ORDER BY created_at DESC NULLS LAST, ${post ? 'post_id' : 'comment_id'}
      LIMIT $limit OFFSET $offset) row_data), '[]'::json) AS items`,
  { type: QueryTypes.SELECT, bind: { id, type, q, author, status, from, to, limit, offset } });
  if (id && !result.items.length) throw missing();
  if (id) return result.items[0];
  return { items: result.items, meta: getPaginationMeta(page, limit, Number(result.total)) };
}

async function lockContent(type, id, transaction) {
  const posts = models.Post.unscoped();
  const comments = models.Comment.unscoped();
  const comment = type === 'COMMENT';
  const identity = comment && await comments.findByPk(id, { attributes: ['post_id'], transaction });
  if (comment && !identity) throw missing();
  // Same order as the user-facing edit and delete operations.
  const locked = { transaction, lock: transaction.LOCK.UPDATE };
  const post = await posts.findByPk(comment ? identity.post_id : id, locked);
  if (!post || post.is_deleted) throw missing();
  if (!comment) return post;
  const row = await comments.findByPk(id, locked);
  if (!row || row.is_deleted || row.post_id !== post.post_id) throw missing();
  if (row.parent_comment_id && !await comments.findOne({ where: {
    comment_id: row.parent_comment_id, post_id: post.post_id, is_deleted: false,
  }, attributes: ['comment_id'], transaction })) throw missing();
  return row;
}

async function syncPost(post, restoring, transaction) {
  const postId = post.post_id;
  const links = await models.PostHashtag.findAll({
    where: { post_id: postId }, attributes: ['hashtag_id'], raw: true, transaction,
  });
  if (links.length) {
    const where = { hashtag_id: links.map(link => link.hashtag_id) };
    if (restoring) await models.Hashtag.increment('post_count', { where, transaction });
    else await models.Hashtag.decrement('post_count', { where: {
      ...where, post_count: { [Op.gt]: 0 },
    }, transaction });
  }
  // Restoration isn't a new user action. Never synthesize historical AI signals.
  if (!restoring && post.visibility === 'PUBLIC') await withdrawPostEvidence(postId, transaction);
  transaction.afterCommit(() => publishPostReactionChange(postId, 'access'));
}

async function moderate(actor, type, id, { reason }, reverseId = null, tx) {
  if (!['POST', 'COMMENT'].includes(type)) throw missing();
  return inTransaction(tx, async transaction => {
    await requirePermission(actor, 'CONTENT_MODERATE', transaction);
    const item = await lockContent(type, id, transaction);
    const author = await models.User.findByPk(item.user_id, { attributes: ['account_id'], transaction });
    if (!author) throw missing();
    if (actor.accountId === author.account_id) throw ApiError.forbidden('Không thể tự xử lý nội dung của mình.');
    const target = { target_type: type, target_id: id, action: 'REMOVE' };
    const current = await models.ModerationAction.findOne({ where: { ...target, reversed_at: null },
      transaction, lock: transaction.LOCK.UPDATE });
    const restoring = reverseId !== null;
    let decision;
    if (restoring) {
      if (!current || current.action_id !== reverseId || current.subject_account_id !== author.account_id) {
        throw ApiError.conflict('Quyết định gỡ không còn hiệu lực.');
      }
      decision = await current.update({ reversed_at: new Date(), reversed_by: actor.accountId,
        reversal_reason: reason }, { transaction });
    } else {
      if (current) throw ApiError.conflict('Nội dung đã được gỡ.');
      decision = await models.ModerationAction.create({ ...target, actor_account_id: actor.accountId,
        subject_account_id: author.account_id, reason }, { transaction });
    }
    if (type === 'POST') await syncPost(item, restoring, transaction);
    const action = restoring ? 'RESTORE' : 'REMOVE';
    const label = type === 'POST' ? 'Bài viết' : 'Bình luận';
    await audit(actor, action, type, id, transaction, decision);
    await notifyDecision(item.user_id, label + (restoring ? ' đã được gỡ bỏ hạn chế' : ' đã bị gỡ do vi phạm'),
      reason, { action_id: decision.action_id, action, target_type: type, target_id: id }, transaction);
    return decision;
  });
}

module.exports = { review, moderate };
