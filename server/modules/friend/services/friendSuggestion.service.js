const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../../utils/modelRegistry');
const { getPaginationMeta } = require('../../../utils/pagination');
const { withUserPair } = require('../helpers/friend.helper');
const ApiError = require('../../../utils/ApiError');

// Only public profiles can be recommended. Never infer a reason from dating data,
// hidden friend lists, inactive accounts or blocked relationships.
const suggestionQuery = `
  WITH edges AS (
    SELECT user_id_1 AS owner_id, user_id_2 AS friend_id FROM friend.friendships
    UNION ALL
    SELECT user_id_2, user_id_1 FROM friend.friendships
  ), my_friends AS (
    SELECT DISTINCT e.friend_id FROM edges e
    JOIN account.users u ON u.user_id = e.friend_id
    JOIN account.accounts a ON a.account_id = u.account_id AND a.is_active = true AND a.role = 'USER'
    LEFT JOIN account.user_profiles p ON p.user_id = u.user_id
    WHERE e.owner_id = :viewerId AND COALESCE(p.privacy_level::text, 'PUBLIC') <> 'PRIVATE'
      AND NOT EXISTS (SELECT 1 FROM friend.user_blocks b
        WHERE (b.blocker_id = :viewerId AND b.blocked_id = u.user_id)
           OR (b.blocked_id = :viewerId AND b.blocker_id = u.user_id))
  ), eligible AS (
    SELECT u.user_id, u.full_name, u.avatar_url, u.bio FROM account.users u
    JOIN account.accounts a ON a.account_id = u.account_id AND a.is_active = true AND a.role = 'USER'
    LEFT JOIN account.user_profiles p ON p.user_id = u.user_id
    WHERE u.user_id <> :viewerId AND COALESCE(p.privacy_level::text, 'PUBLIC') = 'PUBLIC'
      AND NOT EXISTS (SELECT 1 FROM edges e WHERE e.owner_id = :viewerId AND e.friend_id = u.user_id)
      AND NOT EXISTS (SELECT 1 FROM friend.friend_requests r WHERE r.status = 'PENDING'
        AND ((r.sender_id = :viewerId AND r.receiver_id = u.user_id)
          OR (r.receiver_id = :viewerId AND r.sender_id = u.user_id)))
      AND NOT EXISTS (SELECT 1 FROM friend.user_blocks b
        WHERE (b.blocker_id = :viewerId AND b.blocked_id = u.user_id)
           OR (b.blocked_id = :viewerId AND b.blocker_id = u.user_id))
      AND NOT EXISTS (SELECT 1 FROM friend.suggestion_dismissals d
        WHERE d.viewer_id = :viewerId AND d.target_id = u.user_id)
  ), mutual_counts AS (
    SELECT e.owner_id, COUNT(DISTINCT e.friend_id)::integer AS mutual_friend_count
    FROM edges e JOIN my_friends m ON m.friend_id = e.friend_id
    JOIN eligible u ON u.user_id = e.owner_id
    WHERE NOT EXISTS (SELECT 1 FROM friend.user_blocks b
      WHERE (b.blocker_id = e.owner_id AND b.blocked_id = e.friend_id)
         OR (b.blocked_id = e.owner_id AND b.blocker_id = e.friend_id))
    GROUP BY e.owner_id
  ), ranked AS (
    SELECT u.*, COALESCE(m.mutual_friend_count, 0) AS mutual_friend_count
    FROM eligible u LEFT JOIN mutual_counts m ON m.owner_id = u.user_id
    ORDER BY mutual_friend_count DESC, u.full_name ASC, u.user_id ASC
    LIMIT :limit OFFSET :offset
  )
  SELECT (SELECT COUNT(*)::integer FROM eligible) AS total,
    COALESCE((SELECT json_agg(r ORDER BY r.mutual_friend_count DESC, r.full_name ASC, r.user_id ASC)
      FROM ranked r), '[]'::json) AS items
`;

class FriendSuggestionService {
  static async list(viewerId, { page, limit, offset }) {
    const [result] = await sequelize.query(suggestionQuery, {
      replacements: { viewerId, limit, offset }, type: QueryTypes.SELECT,
    });
    return {
      items: result.items.map(({ mutual_friend_count, ...user }) => ({ user, mutual_friend_count })),
      meta: getPaginationMeta(page, limit, result.total),
    };
  }

  static async dismiss(viewerId, targetId) {
    if (viewerId === targetId) throw ApiError.badRequest('Không thể ẩn chính mình');
    // Same pair locks as friendship writes; retries are safe even after a lost response.
    return withUserPair(viewerId, targetId, async transaction => {
      await sequelize.query(`INSERT INTO friend.suggestion_dismissals (viewer_id, target_id, created_at)
        VALUES (:viewerId, :targetId, NOW()) ON CONFLICT (viewer_id, target_id) DO NOTHING`, {
        replacements: { viewerId, targetId }, transaction,
      });
      return { target_id: targetId };
    });
  }
}

module.exports = FriendSuggestionService;
