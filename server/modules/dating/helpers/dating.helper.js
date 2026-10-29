const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');

const { DatingProfile, ConversationMember } = models;

const MAX_DATING_MEDIA = 6;

const DEFAULT_PREFERENCES = {
  min_age: 18,
  max_age: 35,
  preferred_gender: 'ANY',
  max_distance_km: 100,
};

const DATING_USER_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url', 'date_of_birth', 'gender', 'location'];
const MATCH_USER_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url'];

/**
 * Tính tuổi từ ngày sinh
 * @param {string|Date} dateOfBirth
 * @returns {number|null}
 */
const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(dateOfBirth);
  if (Number.isNaN(birthDate.getTime())) return null;
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
};

/**
 * Date -> 'YYYY-MM-DD' (so sánh với cột DATEONLY)
 */
const toDateOnly = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Khoảng ngày sinh tương ứng với khoảng tuổi [minAge, maxAge]
 * @returns {{ latest: string|null, earliest: string|null }} dob phải nằm trong [earliest, latest]
 */
const getBirthDateRange = (minAge, maxAge) => {
  const today = new Date();
  let latest = null;
  let earliest = null;

  if (minAge != null) {
    latest = toDateOnly(new Date(today.getFullYear() - minAge, today.getMonth(), today.getDate()));
  }
  if (maxAge != null) {
    // Người đủ maxAge tuổi sinh sau (today - (maxAge + 1) năm)
    earliest = toDateOnly(new Date(today.getFullYear() - maxAge - 1, today.getMonth(), today.getDate() + 1));
  }
  return { latest, earliest };
};

const formatMedia = (media) => ({
  media_id: media.media_id,
  url: media.url,
  type: media.type,
  is_primary: media.is_primary,
});

/**
 * Primary lên đầu, sau đó theo thời gian tải lên
 */
const sortMedia = (mediaList = []) => [...mediaList].sort((a, b) => {
  if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
  return new Date(a.createdAt) - new Date(b.createdAt);
});

const formatPreferences = (preference) => {
  if (!preference) return { ...DEFAULT_PREFERENCES };
  return {
    pref_id: preference.pref_id,
    min_age: preference.min_age,
    max_age: preference.max_age,
    preferred_gender: preference.preferred_gender,
    max_distance_km: preference.max_distance_km,
  };
};

const formatDatingUser = (user) => (user ? {
  user_id: user.user_id,
  full_name: user.full_name,
  avatar_url: user.avatar_url,
  date_of_birth: user.date_of_birth,
  gender: user.gender,
  location: user.location,
} : null);

/**
 * Lấy dating profile của user hoặc throw 404 nếu chưa tạo
 */
const requireDatingProfile = async (userId, options = {}) => {
  const profile = await DatingProfile.findOne({ where: { user_id: userId }, ...options });
  if (!profile) {
    throw ApiError.notFound('Bạn chưa tạo dating profile. Vui lòng tạo trước khi sử dụng tính năng hẹn hò.');
  }
  return profile;
};

/**
 * Tìm conversation DIRECT đã có giữa 2 user (nếu có)
 * @returns {Promise<string|null>} conversation_id
 */
const findDirectConversationId = async (userId1, userId2, options = {}) => {
  const mine = await ConversationMember.findAll({
    where: { user_id: userId1 },
    attributes: ['conversation_id'],
    include: [{ model: models.Conversation, as: 'conversation', attributes: ['conversation_id'], where: { type: 'DIRECT' } }],
    ...options,
  });
  if (mine.length === 0) return null;

  const shared = await ConversationMember.findOne({
    where: { user_id: userId2, conversation_id: mine.map((m) => m.conversation_id) },
    attributes: ['conversation_id'],
    ...options,
  });
  return shared ? shared.conversation_id : null;
};

/**
 * Cặp user -> thứ tự cố định (user_id_1 < user_id_2) để tránh match trùng
 */
const orderedPair = (userId1, userId2) => [userId1, userId2].sort();

module.exports = {
  MAX_DATING_MEDIA,
  DEFAULT_PREFERENCES,
  DATING_USER_ATTRIBUTES,
  MATCH_USER_ATTRIBUTES,
  calculateAge,
  toDateOnly,
  getBirthDateRange,
  formatMedia,
  sortMedia,
  formatPreferences,
  formatDatingUser,
  requireDatingProfile,
  findDirectConversationId,
  orderedPair,
};

