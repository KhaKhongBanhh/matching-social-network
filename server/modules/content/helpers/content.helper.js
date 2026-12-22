const { Op, fn, col } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { formatMusic } = require('./music');
const {
  USER_BASIC_ATTRIBUTES,
  areFriends,
  isBlockedEither,
  getFriendIds,
  getBlockedUserIds,
  formatUser,
} = require('../../friend/helpers/friend.helper');

const {
  User, Post, PostMedia, PostReaction, Comment, CommentLike,
  Hashtag, SavedPost, PostShare,
} = models;

const POST_VISIBILITIES = ['PUBLIC', 'FRIENDS', 'PRIVATE'];
const REACTION_TYPES = ['LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'];
const MAX_POST_MEDIA = 10;
const MAX_HASHTAGS_PER_POST = 30;
const MAX_HASHTAG_LENGTH = 100;

// ==========================================================
// HASHTAG
// ==========================================================

/**
 * Tách hashtag từ nội dung bài viết.
 * Hỗ trợ tiếng Việt có dấu (VD: #DuLịch -> "dulịch"), loại bỏ trùng lặp.
 * @param {string} content
 * @returns {string[]} Danh sách tên hashtag (lowercase, không có dấu #)
 */
const extractHashtags = (content) => {
  if (!content) return [];
  const regex = /(?<![\p{L}\p{N}_&/])#([\p{L}\p{N}_]+)/gu;
  const names = new Set();
  let match;
  while ((match = regex.exec(content)) !== null) {
    const name = match[1].toLowerCase();
    if (name.length <= MAX_HASHTAG_LENGTH) names.add(name);
    if (names.size >= MAX_HASHTAGS_PER_POST) break;
  }
  return [...names];
};

/**
 * Chuẩn hóa tên hashtag từ URL param (bỏ dấu #, trim, lowercase)
 */
const normalizeHashtagName = (name) => String(name || '').trim().replace(/^#+/, '').toLowerCase();

// ==========================================================
// VISIBILITY & BLOCK
// ==========================================================

/**
 * Lấy context của người xem: danh sách bạn bè + danh sách user có quan hệ chặn
 * @returns {Promise<{friendIds: string[], blockedIds: string[]}>}
 */
const getViewerContext = async (userId) => {
  const [friendIds, blockedIds] = await Promise.all([
    getFriendIds(userId),
    getBlockedUserIds(userId),
  ]);
  return { friendIds, blockedIds };
};

/**
 * Điều kiện where cho các bài viết mà user được phép xem:
 * - Bài của chính mình
 * - Bài PUBLIC của mọi người (trừ người có quan hệ chặn)
 * - Bài FRIENDS của bạn bè
 */
const buildVisiblePostWhere = (userId, { friendIds, blockedIds }) => {
  const visibilityOr = [
    { user_id: userId },
    { visibility: 'PUBLIC' },
  ];
  if (friendIds.length) {
    visibilityOr.push({ visibility: 'FRIENDS', user_id: { [Op.in]: friendIds } });
  }

  const conditions = [{ is_deleted: false }, { [Op.or]: visibilityOr }];
  if (blockedIds.length) {
    conditions.push({ user_id: { [Op.notIn]: blockedIds } });
  }

  return { [Op.and]: conditions };
};

/**
 * Kiểm tra user có quyền xem 1 bài viết không
 * @param {Post} post
 * @param {string} viewerId
 */
const canViewPost = async (post, viewerId, options = {}) => {
  if (!post || post.is_deleted) return false;
  if (post.user_id === viewerId) return true;
  if (await isBlockedEither(post.user_id, viewerId, options)) return false;
  if (post.visibility === 'PUBLIC') return true;
  if (post.visibility === 'FRIENDS') return areFriends(post.user_id, viewerId, options);
  return false; // PRIVATE
};

/**
 * Lấy bài viết mà user được phép xem, nếu không -> 404
 * (không phân biệt "không tồn tại" và "không có quyền" để bảo vệ quyền riêng tư)
 */
const getAccessiblePost = async (postId, viewerId) => {
  const post = await Post.findOne({ where: { post_id: postId, is_deleted: false } });
  if (!post || !(await canViewPost(post, viewerId))) {
    throw ApiError.notFound('Bài viết không tồn tại hoặc bạn không có quyền xem');
  }
  return post;
};

// READ COMMITTED takes a new snapshot for the second query. A removal might
// have committed while this writer was waiting on the parent post row.
async function lockVisiblePost(postId, transaction, deletingComment = false) {
  const locked = await Post.unscoped().findOne({ where: { post_id: postId, is_deleted: false },
    transaction, lock: transaction.LOCK.UPDATE });
  if (!locked || deletingComment) return locked;
  return Post.findByPk(postId, { transaction });
}

// ==========================================================
// FORMAT & ENRICH BÀI VIẾT
// ==========================================================

/**
 * Các include chuẩn khi lấy bài viết
 */
const POST_INCLUDES = () => [
  { model: models.MusicTrack, as: 'musicTrack' },
  { model: User, as: 'author', attributes: USER_BASIC_ATTRIBUTES },
  { model: PostMedia, as: 'media', attributes: ['media_id', 'url', 'type', 'order_index'] },
  { model: Hashtag, as: 'hashtags', attributes: ['hashtag_id', 'name'], through: { attributes: [] } },
];

const emptyReactionCount = () => ({ total: 0 });

/**
 * Đếm reactions của danh sách bài viết (group theo post + type)
 * @returns {Promise<Map<string, object>>} post_id -> { total, LIKE, LOVE,... }
 */
const countReactionsByPost = async (postIds, { transaction } = {}) => {
  const map = new Map();
  if (!postIds.length) return map;

  const rows = await PostReaction.findAll({
    attributes: ['post_id', 'type', [fn('COUNT', col('reaction_id')), 'count']],
    where: { post_id: { [Op.in]: postIds } },
    group: ['post_id', 'type'],
    raw: true,
    transaction,
  });

  for (const row of rows) {
    const summary = map.get(row.post_id) || emptyReactionCount();
    const count = parseInt(row.count, 10) || 0;
    summary[row.type] = count;
    summary.total += count;
    map.set(row.post_id, summary);
  }
  return map;
};

/**
 * Đếm số dòng theo post_id cho 1 model (Comment, PostShare,...)
 * @returns {Promise<Map<string, number>>}
 */
const countByPost = async (Model, pkField, postIds, extraWhere = {}) => {
  const map = new Map();
  if (!postIds.length) return map;

  const rows = await Model.findAll({
    attributes: ['post_id', [fn('COUNT', col(pkField)), 'count']],
    where: { post_id: { [Op.in]: postIds }, ...extraWhere },
    group: ['post_id'],
    raw: true,
  });
  for (const row of rows) map.set(row.post_id, parseInt(row.count, 10) || 0);
  return map;
};

/**
 * Format 1 bài viết trả về client
 */
const formatPost = (post, stats = {}) => ({
  music: formatMusic(post),
  post_id: post.post_id,
  user_id: post.user_id,
  content: post.content,
  visibility: post.visibility,
  created_at: post.createdAt,
  updated_at: post.updatedAt,
  author: formatUser(post.author),
  media: (post.media || [])
    .slice()
    .sort((a, b) => a.order_index - b.order_index)
    .map((m) => ({ media_id: m.media_id, url: m.url, type: m.type, order_index: m.order_index })),
  hashtags: (post.hashtags || []).map((h) => ({ hashtag_id: h.hashtag_id, name: h.name })),
  reactions_count: stats.reactions_count || emptyReactionCount(),
  comments_count: stats.comments_count || 0,
  shares_count: stats.shares_count || 0,
  my_reaction: stats.my_reaction || null,
  is_saved: !!stats.is_saved,
});

/**
 * Gắn thêm thống kê (reactions, comments, shares, my_reaction, is_saved)
 * cho danh sách bài viết bằng các query batch (tránh N+1)
 * @param {Post[]} posts - Đã include author, media, hashtags
 * @param {string} viewerId
 */
const enrichPosts = async (posts, viewerId) => {
  if (!posts.length) return [];
  const postIds = posts.map((p) => p.post_id);

  const [reactionMap, commentMap, shareMap, myReactions, mySaves] = await Promise.all([
    countReactionsByPost(postIds),
    countByPost(Comment, 'comment_id', postIds, { is_deleted: false }),
    countByPost(PostShare, 'share_id', postIds),
    PostReaction.findAll({
      where: { post_id: { [Op.in]: postIds }, user_id: viewerId },
      attributes: ['post_id', 'type'],
      raw: true,
    }),
    SavedPost.findAll({
      where: { post_id: { [Op.in]: postIds }, user_id: viewerId },
      attributes: ['post_id'],
      raw: true,
    }),
  ]);

  const myReactionMap = new Map(myReactions.map((r) => [r.post_id, r.type]));
  const savedSet = new Set(mySaves.map((s) => s.post_id));

  return posts.map((post) => formatPost(post, {
    reactions_count: reactionMap.get(post.post_id),
    comments_count: commentMap.get(post.post_id),
    shares_count: shareMap.get(post.post_id),
    my_reaction: myReactionMap.get(post.post_id),
    is_saved: savedSet.has(post.post_id),
  }));
};

/**
 * Lấy đầy đủ bài viết theo danh sách ID (giữ nguyên thứ tự ID truyền vào)
 * Dùng sau bước phân trang chỉ lấy ID -> tránh các vấn đề subquery khi include hasMany + limit
 */
const fetchPostsByIds = async (postIds, viewerId) => {
  if (!postIds.length) return [];
  const posts = await Post.findAll({
    where: { post_id: { [Op.in]: postIds } },
    include: POST_INCLUDES(),
  });
  const postMap = new Map(posts.map((p) => [p.post_id, p]));
  const ordered = postIds.map((id) => postMap.get(id)).filter(Boolean);
  return enrichPosts(ordered, viewerId);
};

/**
 * Lấy summary reactions của 1 bài viết
 */
const getReactionSummary = async (postId, options = {}) => {
  const map = await countReactionsByPost([postId], options);
  return map.get(postId) || emptyReactionCount();
};

// ==========================================================
// COMMENT
// ==========================================================

/**
 * Format comment trả về client
 */
const formatComment = (comment, stats = {}) => ({
  comment_id: comment.comment_id,
  post_id: comment.post_id,
  user_id: comment.user_id,
  parent_comment_id: comment.parent_comment_id,
  content: comment.content,
  author: formatUser(comment.user),
  likes_count: stats.likes_count || 0,
  replies_count: stats.replies_count || 0,
  is_liked: !!stats.is_liked,
  created_at: comment.createdAt,
  updated_at: comment.updatedAt,
});

/**
 * Gắn likes_count, replies_count, is_liked cho danh sách comments (batch query)
 * @param {Comment[]} comments - Đã include user
 */
const enrichComments = async (comments, viewerId) => {
  if (!comments.length) return [];
  const commentIds = comments.map((c) => c.comment_id);

  const [likeRows, replyRows, myLikes] = await Promise.all([
    CommentLike.findAll({
      attributes: ['comment_id', [fn('COUNT', col('like_id')), 'count']],
      where: { comment_id: { [Op.in]: commentIds } },
      group: ['comment_id'],
      raw: true,
    }),
    Comment.findAll({
      attributes: ['parent_comment_id', [fn('COUNT', col('comment_id')), 'count']],
      where: { parent_comment_id: { [Op.in]: commentIds }, is_deleted: false },
      group: ['parent_comment_id'],
      raw: true,
    }),
    CommentLike.findAll({
      where: { comment_id: { [Op.in]: commentIds }, user_id: viewerId },
      attributes: ['comment_id'],
      raw: true,
    }),
  ]);

  const likeMap = new Map(likeRows.map((r) => [r.comment_id, parseInt(r.count, 10) || 0]));
  const replyMap = new Map(replyRows.map((r) => [r.parent_comment_id, parseInt(r.count, 10) || 0]));
  const likedSet = new Set(myLikes.map((l) => l.comment_id));

  return comments.map((c) => formatComment(c, {
    likes_count: likeMap.get(c.comment_id),
    replies_count: replyMap.get(c.comment_id),
    is_liked: likedSet.has(c.comment_id),
  }));
};

/**
 * Chuẩn hóa danh sách ID truyền qua multipart/JSON
 * Hỗ trợ: mảng, chuỗi JSON '["a","b"]', chuỗi phân tách bởi dấu phẩy 'a,b', hoặc 1 chuỗi
 */
const parseIdList = (value) => {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.map(String).map((v) => v.trim()).filter(Boolean);

  const str = String(value).trim();
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map(String).map((v) => v.trim()).filter(Boolean);
    } catch (error) {
      // Không phải JSON hợp lệ -> xử lý như chuỗi bên dưới
    }
  }
  return str.split(',').map((v) => v.trim()).filter(Boolean);
};

module.exports = {
  lockVisiblePost,
  POST_VISIBILITIES,
  REACTION_TYPES,
  MAX_POST_MEDIA,
  extractHashtags,
  normalizeHashtagName,
  getViewerContext,
  buildVisiblePostWhere,
  canViewPost,
  getAccessiblePost,
  POST_INCLUDES,
  formatPost,
  enrichPosts,
  fetchPostsByIds,
  getReactionSummary,
  formatComment,
  enrichComments,
  parseIdList,
};
