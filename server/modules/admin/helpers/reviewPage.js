const { getPaginationMeta } = require('../../../utils/pagination');

// Use only fixed internal column names. The count and page share one snapshot.
const pageSQL = order => `
  SELECT (SELECT count(*) FROM results) AS total,
    COALESCE((SELECT json_agg(item ORDER BY ${order}) FROM (
      SELECT * FROM results ORDER BY ${order} LIMIT $limit OFFSET $offset
    ) AS item), '[]'::json) AS items`;
const pageData = ({ items, total }, { page, limit }) =>
  ({ items, meta: getPaginationMeta(page, limit, Number(total)) });

const createdDuring = alias => `
  (CAST($from AS date) IS NULL OR ${alias}.created_at >= (CAST($from AS date)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
  AND (CAST($to AS date) IS NULL OR ${alias}.created_at < ((CAST($to AS date)+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))`;

module.exports = { pageSQL, pageData, createdDuring };
