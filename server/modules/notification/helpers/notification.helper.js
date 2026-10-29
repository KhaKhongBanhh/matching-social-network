const NOTIFICATION_TYPES = [
  'FRIEND_REQUEST', 'FRIEND_ACCEPT', 'POST_LIKE', 'POST_COMMENT',
  'COMMENT_LIKE', 'POST_SHARE', 'DATING_MATCH', 'MESSAGE', 'CALL', 'SYSTEM',
];

/**
 * Map notification type -> field trong user_notification_settings.
 * Type không có trong map (SYSTEM) luôn được gửi.
 */
const SETTING_BY_TYPE = {
  FRIEND_REQUEST: 'friend_requests',
  FRIEND_ACCEPT: 'friend_requests',
  POST_LIKE: 'post_likes',
  POST_SHARE: 'post_likes',
  POST_COMMENT: 'post_comments',
  COMMENT_LIKE: 'post_comments',
  DATING_MATCH: 'dating_matches',
  MESSAGE: 'messages',
  CALL: 'messages',
};

const SETTING_FIELDS = [
  'push_enabled', 'email_enabled', 'friend_requests',
  'messages', 'post_likes', 'post_comments', 'dating_matches',
];

const DEFAULT_SETTINGS = {
  push_enabled: true,
  email_enabled: true,
  friend_requests: true,
  messages: true,
  post_likes: true,
  post_comments: true,
  dating_matches: true,
};

const SENDER_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url'];

/**
 * Chuẩn hóa notification trả về cho client (snake_case + sender)
 */
const formatNotification = (notification) => {
  const plain = typeof notification.toJSON === 'function' ? notification.toJSON() : notification;
  return {
    notification_id: plain.notification_id,
    recipient_id: plain.recipient_id,
    sender_id: plain.sender_id,
    type: plain.type,
    title: plain.title,
    body: plain.body,
    data: plain.data,
    is_read: plain.is_read,
    sender: plain.sender || null,
    created_at: plain.createdAt || plain.created_at,
  };
};

module.exports = {
  NOTIFICATION_TYPES,
  SETTING_BY_TYPE,
  SETTING_FIELDS,
  DEFAULT_SETTINGS,
  SENDER_ATTRIBUTES,
  formatNotification,
};

