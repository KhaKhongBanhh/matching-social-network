const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { saveFiles, deleteFile, deleteFiles } = require('../../../utils/fileStorage');
const { isBlockedEither } = require('../../friend/helpers/friend.helper');
const {
  MAX_DATING_MEDIA,
  DEFAULT_PREFERENCES,
  DATING_USER_ATTRIBUTES,
  calculateAge,
  formatMedia,
  sortMedia,
  formatPreferences,
  formatDatingUser,
  requireDatingProfile,
} = require('../helpers/dating.helper');

const { DatingProfile, DatingMedia, DatingPreference, User } = models;

const PROFILE_INCLUDE = [
  { model: DatingMedia, as: 'media', required: false },
  { model: DatingPreference, as: 'preference', required: false },
  { model: User, as: 'user', attributes: DATING_USER_ATTRIBUTES },
];

const formatProfile = (profile) => {
  const user = formatDatingUser(profile.user);
  return {
    dating_profile_id: profile.dating_profile_id,
    user_id: profile.user_id,
    bio: profile.bio,
    is_active: profile.is_active,
    user,
    age: user ? calculateAge(user.date_of_birth) : null,
    media: sortMedia(profile.media).map(formatMedia),
    preferences: formatPreferences(profile.preference),
    created_at: profile.createdAt,
    updated_at: profile.updatedAt,
  };
};

class DatingProfileService {
  static async fetchProfile(where) {
    return DatingProfile.findOne({ where, include: PROFILE_INCLUDE });
  }

  /**
   * Tạo hoặc cập nhật dating profile (bio, is_active, upload thêm media)
   * @param {string} userId
   * @param {{ bio?: string, is_active?: boolean }} fields
   * @param {object[]} files - multer files (field `media`)
   */
  static async upsertProfile(userId, { bio, is_active: isActive } = {}, files = []) {
    const existing = await DatingProfile.findOne({ where: { user_id: userId } });

    // Kiểm tra giới hạn số lượng media trước khi lưu file
    const existingMediaCount = existing
      ? await DatingMedia.count({ where: { dating_profile_id: existing.dating_profile_id } })
      : 0;
    if (existingMediaCount + files.length > MAX_DATING_MEDIA) {
      throw ApiError.badRequest(`Dating profile chỉ được tối đa ${MAX_DATING_MEDIA} ảnh/video (hiện có ${existingMediaCount}).`);
    }

    const savedFiles = files.length > 0 ? await saveFiles(files, 'dating') : [];

    try {
      await sequelize.transaction(async (transaction) => {
        let profile = existing;
        if (!profile) {
          profile = await DatingProfile.create({
            user_id: userId,
            bio: bio ?? null,
            is_active: isActive ?? true,
          }, { transaction });
        } else {
          const updates = {};
          if (bio !== undefined) updates.bio = bio;
          if (isActive !== undefined) updates.is_active = isActive;
          if (Object.keys(updates).length > 0) await profile.update(updates, { transaction });
        }

        // Preferences mặc định (nếu chưa có)
        await DatingPreference.findOrCreate({
          where: { dating_profile_id: profile.dating_profile_id },
          defaults: { dating_profile_id: profile.dating_profile_id, ...DEFAULT_PREFERENCES },
          transaction,
        });

        // Media mới: ảnh đầu tiên là primary nếu chưa có primary
        if (savedFiles.length > 0) {
          const hasPrimary = await DatingMedia.count({
            where: { dating_profile_id: profile.dating_profile_id, is_primary: true },
            transaction,
          }) > 0;
          await DatingMedia.bulkCreate(savedFiles.map((file, index) => ({
            dating_profile_id: profile.dating_profile_id,
            url: file.url,
            type: file.type,
            is_primary: index === 0 && !hasPrimary,
          })), { transaction });
        }
      });
    } catch (error) {
      await deleteFiles(savedFiles.map((f) => f.url));
      throw error;
    }

    return DatingProfileService.getMyProfile(userId);
  }

  static async getMyProfile(userId) {
    const profile = await DatingProfileService.fetchProfile({ user_id: userId });
    if (!profile) throw ApiError.notFound('Bạn chưa tạo dating profile.');
    return formatProfile(profile);
  }

  /**
   * Xem dating profile của user khác: chỉ khi is_active và không bị chặn
   */
  static async getUserProfile(viewerId, targetUserId) {
    if (viewerId === targetUserId) return DatingProfileService.getMyProfile(viewerId);

    if (await isBlockedEither(viewerId, targetUserId)) {
      throw ApiError.notFound('Không tìm thấy dating profile');
    }
    const profile = await DatingProfileService.fetchProfile({ user_id: targetUserId, is_active: true });
    if (!profile) throw ApiError.notFound('Không tìm thấy dating profile');

    const result = formatProfile(profile);
    delete result.preferences; // sở thích của người khác là riêng tư
    return result;
  }

  static async deleteMedia(userId, mediaId) {
    const profile = await requireDatingProfile(userId);
    const media = await DatingMedia.findOne({
      where: { media_id: mediaId, dating_profile_id: profile.dating_profile_id },
    });
    if (!media) throw ApiError.notFound('Không tìm thấy media');

    await sequelize.transaction(async (transaction) => {
      await media.destroy({ transaction });

      // Nếu xóa ảnh primary -> đẩy ảnh cũ nhất còn lại lên làm primary
      if (media.is_primary) {
        const next = await DatingMedia.findOne({
          where: { dating_profile_id: profile.dating_profile_id },
          order: [['createdAt', 'ASC']],
          transaction,
        });
        if (next) await next.update({ is_primary: true }, { transaction });
      }
    });

    await deleteFile(media.url);
  }

  static async setPrimaryMedia(userId, mediaId) {
    const profile = await requireDatingProfile(userId);
    const media = await DatingMedia.findOne({
      where: { media_id: mediaId, dating_profile_id: profile.dating_profile_id },
    });
    if (!media) throw ApiError.notFound('Không tìm thấy media');

    await sequelize.transaction(async (transaction) => {
      await DatingMedia.update(
        { is_primary: false },
        { where: { dating_profile_id: profile.dating_profile_id }, transaction },
      );
      await media.update({ is_primary: true }, { transaction });
    });

    return formatMedia(await media.reload());
  }

  // ==================== PREFERENCES ====================

  static async getPreferences(userId) {
    const profile = await requireDatingProfile(userId);
    const [preference] = await DatingPreference.findOrCreate({
      where: { dating_profile_id: profile.dating_profile_id },
      defaults: { dating_profile_id: profile.dating_profile_id, ...DEFAULT_PREFERENCES },
    });
    return formatPreferences(preference);
  }

  static async updatePreferences(userId, payload) {
    const profile = await requireDatingProfile(userId);
    const [preference] = await DatingPreference.findOrCreate({
      where: { dating_profile_id: profile.dating_profile_id },
      defaults: { dating_profile_id: profile.dating_profile_id, ...DEFAULT_PREFERENCES },
    });

    const updates = {};
    ['min_age', 'max_age', 'preferred_gender', 'max_distance_km'].forEach((field) => {
      if (payload[field] !== undefined) updates[field] = payload[field];
    });

    // Kiểm tra min_age <= max_age sau khi gộp với giá trị đang lưu
    const minAge = updates.min_age ?? preference.min_age;
    const maxAge = updates.max_age ?? preference.max_age;
    if (minAge != null && maxAge != null && maxAge < minAge) {
      throw ApiError.badRequest('Tuổi tối đa phải lớn hơn hoặc bằng tuổi tối thiểu');
    }

    if (Object.keys(updates).length > 0) await preference.update(updates);
    return formatPreferences(preference);
  }
}

module.exports = DatingProfileService;

