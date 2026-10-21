/**
 * Tạo pagination metadata cho response
 * @param {number} page - Trang hiện tại
 * @param {number} limit - Số items mỗi trang
 * @param {number} total - Tổng số items
 */
const getPaginationMeta = (page, limit, total) => {
  const totalPages = Math.ceil(total / limit);
  return {
    current_page: page,
    per_page: limit,
    total_items: total,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
  };
};

/**
 * Parse query params cho pagination
 * @param {object} query - req.query
 * @param {number} defaultLimit - Giới hạn mặc định
 * @param {number} maxLimit - Giới hạn tối đa
 */
const parsePagination = (query, defaultLimit = 20, maxLimit = 50) => {
  let page = parseInt(query.page) || 1;
  let limit = parseInt(query.limit) || defaultLimit;

  if (page < 1) page = 1;
  if (limit < 1) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

/**
 * Cursor-based pagination (dùng cho message, feed)
 * @param {object} query - req.query
 * @param {number} defaultLimit - Giới hạn mặc định
 */
const parseCursorPagination = (query, defaultLimit = 20) => {
  const cursor = query.cursor || null;
  let limit = parseInt(query.limit) || defaultLimit;
  if (limit > 50) limit = 50;
  return { cursor, limit };
};

module.exports = { getPaginationMeta, parsePagination, parseCursorPagination };
