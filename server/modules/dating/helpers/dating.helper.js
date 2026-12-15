const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { checkDatingAccess } = require('./suspension');

const { DatingProfile, Account, User, ConversationMember } = models;

const MAX_DATING_MEDIA = 6;

const DEFAULT_PREFERENCES = {
  min_age: 18,
  max_age: 35,
  preferred_gender: 'ANY',
  max_distance_km: 100,
  distance_filter_enabled: false,
};

const DATING_USER_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url', 'date_of_birth', 'gender'];
const MATCH_USER_ATTRIBUTES = ['user_id', 'full_name', 'avatar_url'];

/**
 * Tính tuổi từ ngày sinh
 * @param {string|Date} dateOfBirth
 * @returns {number|null}
 */
const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const today = new Date();
  const [year, month, day] = (dateOfBirth instanceof Date ? toDateOnly(dateOfBirth) : String(dateOfBirth)).split('-').map(Number);
  if (!year || !month || !day) return null;
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) age--;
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
  const birthdayCutoff = age => {
    const year = today.getFullYear() - age;
    const month = today.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(today.getDate(), lastDay));
  };
  let latest = null;
  let earliest = null;

  if (minAge != null) {
    latest = toDateOnly(birthdayCutoff(minAge));
  }
  if (maxAge != null) {
    // Người đủ maxAge tuổi sinh sau (today - (maxAge + 1) năm)
    const cutoff = birthdayCutoff(maxAge + 1);
    cutoff.setDate(cutoff.getDate() + 1);
    earliest = toDateOnly(cutoff);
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
    distance_filter_enabled: preference.distance_filter_enabled,
  };
};

const formatDatingUser = (user) => (user ? {
  user_id: user.user_id,
  full_name: user.full_name,
  avatar_url: user.avatar_url,
  gender: user.gender,
} : null);

const eligibleAccount = () => ({
  model: Account, as: 'account', attributes: [], where: { is_active: true, role: 'USER' }, required: true,
});

const adultBirthDate = () => ({ [Op.lte]: getBirthDateRange(18, null).latest });

const requireEligibleUser = async (userId, transaction) => {
  const user = await User.findByPk(userId, { attributes: DATING_USER_ATTRIBUTES, include: [eligibleAccount()], transaction });
  if (!user) throw ApiError.forbidden('Tài khoản không khả dụng cho Hẹn hò.');
  const age = calculateAge(user.date_of_birth);
  if (age === null || age < 18) throw ApiError.forbidden('Hẹn hò dành cho người từ 18 tuổi. Hãy kiểm tra ngày sinh trong hồ sơ cá nhân.');
  return user;
};

/**
 * Lấy dating profile của user hoặc throw 404 nếu chưa tạo
 */
const requireDatingProfile = async (userId, options = {}) => {
  await requireEligibleUser(userId, options.transaction);
  await checkDatingAccess(userId, options.transaction);
  const profile = await DatingProfile.findOne({ where: { user_id: userId }, ...options });
  if (!profile) {
    throw ApiError.notFound('Bạn chưa tạo dating profile. Vui lòng tạo trước khi sử dụng tính năng hẹn hò.');
  }
  return profile;
};

const requireActiveProfile = async (userId, options) => {
  const profile = await requireDatingProfile(userId, options);
  if (!profile.is_active) throw ApiError.forbidden('Hồ sơ Hẹn hò đang tạm ẩn.');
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
  eligibleAccount,
  adultBirthDate,
  requireEligibleUser,
  requireActiveProfile,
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

