const { Op, literal } = require('sequelize');
const { suspendedProfileIds, checkDatingAccess, suspensions } = require('../helpers/suspension');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { saveFiles, deleteFile, deleteFiles } = require('../../../utils/fileStorage');
const { isBlockedEither, withUserPair } = require('../../friend/helpers/friend.helper');
const { recordBioConsentOnCreation } = require('../../ai_data/services/matchingConsent.service');
const { isRegionCode } = require('../helpers/datingRegions');
const { datingCatalogPatch, formatDatingCatalogFields } = require('../helpers/datingCatalog');
const {
  MAX_DATING_MEDIA, DEFAULT_PREFERENCES, DATING_USER_ATTRIBUTES, calculateAge,
  formatMedia, sortMedia, formatPreferences, formatDatingUser, requireDatingProfile,
  requireEligibleUser, requireActiveProfile, adultBirthDate, eligibleAccount,
} = require('../helpers/dating.helper');

const { DatingProfile, DatingMedia, DatingPreference, User } = models;

async function fetchProfile(userId, transaction, publicView = false) {
  const profile = await DatingProfile.findOne({
    where: { user_id: userId, ...(publicView && { is_active: true,
      dating_profile_id: { [Op.notIn]: literal(suspendedProfileIds) } }) },
    include: [
      { model: DatingMedia, as: 'media' },
      ...(!publicView ? [{ model: DatingPreference, as: 'preference' }] : []),
      {
        model: User, as: 'user', attributes: DATING_USER_ATTRIBUTES,
        ...(publicView && { where: { date_of_birth: adultBirthDate() }, include: [eligibleAccount()] }),
      },
    ],
    transaction,
  });
  if (!profile) throw ApiError.notFound('Không tìm thấy hồ sơ Hẹn hò.');
  return {
    dating_profile_id: profile.dating_profile_id,
    user_id: profile.user_id,
    bio: profile.bio,
    is_active: profile.is_active,
    user: formatDatingUser(profile.user),
    age: calculateAge(profile.user.date_of_birth),
    media: sortMedia(profile.media).map(formatMedia),
    ...formatDatingCatalogFields(profile),
    ...(!publicView && {
      region_code: profile.region_code ?? null,
      preferences: formatPreferences(profile.preference),
    }),
    created_at: profile.createdAt,
    updated_at: profile.updatedAt,
  };
}

class DatingProfileService {
  static async upsertProfile(userId, fields = {}, files = []) {
    const { bio, is_active: isActive, region_code: requestedRegion, bio_gemini_consent: bioGeminiConsent } = fields;
    const regionCode = requestedRegion === '' ? null : requestedRegion;
    if (regionCode != null && !isRegionCode(regionCode)) throw ApiError.badRequest('Khu vực Hẹn hò không hợp lệ.');
    const catalogUpdates = datingCatalogPatch(fields);
    let savedFiles = [];
    try {
      await withUserPair(userId, userId, async transaction => {
        await requireEligibleUser(userId, transaction);
        await checkDatingAccess(userId, transaction);
        let profile = await DatingProfile.findOne({ where: { user_id: userId }, transaction });
        const count = profile ? await DatingMedia.count({ where: { dating_profile_id: profile.dating_profile_id }, transaction }) : 0;
        if (count + files.length > MAX_DATING_MEDIA) throw ApiError.badRequest('Hồ sơ Hẹn hò chứa tối đa 6 ảnh hoặc video.');
        savedFiles = await saveFiles(files, 'dating');
        if (!profile) {
          profile = await DatingProfile.create({
            user_id: userId, bio: bio ?? null, is_active: isActive ?? true, region_code: regionCode ?? null,
            ...catalogUpdates,
          }, { transaction });
          if (typeof bioGeminiConsent === 'boolean') {
            await recordBioConsentOnCreation(userId, bioGeminiConsent, transaction);
          }
        } else {
          const updates = { ...catalogUpdates };
          if (bio !== undefined) updates.bio = bio;
          if (isActive !== undefined) updates.is_active = isActive;
          if (regionCode !== undefined) updates.region_code = regionCode;
          if (Object.keys(updates).length) await profile.update(updates, { transaction });
        }

        const profileId = profile.dating_profile_id;
        const [preference] = await DatingPreference.findOrCreate({
          where: { dating_profile_id: profileId }, defaults: DEFAULT_PREFERENCES, transaction,
        });
        if (regionCode === null && preference.distance_filter_enabled) {
          await preference.update({ distance_filter_enabled: false }, { transaction });
        }
        if (savedFiles.length) {
          const hasPrimary = await DatingMedia.count({ where: { dating_profile_id: profileId, is_primary: true }, transaction }) > 0;
          await DatingMedia.bulkCreate(savedFiles.map((file, index) => ({
            dating_profile_id: profileId, url: file.url, type: file.type, is_primary: !hasPrimary && index === 0,
          })), { transaction });
        }
      });
    } catch (error) {
      await deleteFiles(savedFiles.map(file => file.url));
      throw error;
    }
    return DatingProfileService.getMyProfile(userId);
  }

  static async getMyProfile(userId) {
    await requireEligibleUser(userId);
    const [profile, [suspension]] = await Promise.all([fetchProfile(userId), suspensions([userId])]);
    return { ...profile, is_suspended: !!suspension, suspended_until: suspension?.expires_at ?? null };
  }

  static async getUserProfile(viewerId, targetUserId) {
    if (viewerId === targetUserId) return DatingProfileService.getMyProfile(viewerId);
    return withUserPair(viewerId, targetUserId, async transaction => {
      await requireActiveProfile(viewerId, { transaction });
      if (await isBlockedEither(viewerId, targetUserId, { transaction })) throw ApiError.notFound('Không tìm thấy hồ sơ Hẹn hò.');
      return fetchProfile(targetUserId, transaction, true);
    });
  }

  static async getMediaFilename(userId, mediaId) {
    const media = await DatingMedia.findByPk(mediaId, {
      include: [{ model: DatingProfile, as: 'datingProfile', attributes: ['user_id'] }],
    });
    const match = /^\/uploads\/dating\/([a-z\d_-]+\.(?:jpg|png|gif|webp|mp4|mpeg|mov))$/i.exec(media?.url ?? '');
    if (!match || !media.datingProfile) throw ApiError.notFound('Không tìm thấy ảnh hoặc video.');
    await DatingProfileService.getUserProfile(userId, media.datingProfile.user_id);
    return match[1];
  }

  static async deleteMedia(userId, mediaId) {
    const url = await withUserPair(userId, userId, async transaction => {
      const profile = await requireDatingProfile(userId, { transaction });
      const where = { dating_profile_id: profile.dating_profile_id };
      const media = await DatingMedia.findOne({ where: { ...where, media_id: mediaId }, transaction });
      if (!media) throw ApiError.notFound('Không tìm thấy ảnh hoặc video.');
      await media.destroy({ transaction });
      if (media.is_primary) {
        const next = await DatingMedia.findOne({ where, order: [['createdAt', 'ASC'], ['media_id', 'ASC']], transaction });
        if (next) await next.update({ is_primary: true }, { transaction });
      }
      return media.url;
    });
    if (/^\/uploads\/dating\/[^/\\]+$/.test(url)) await deleteFile(url);
  }

  static async setPrimaryMedia(userId, mediaId) {
    return withUserPair(userId, userId, async transaction => {
      const profile = await requireDatingProfile(userId, { transaction });
      const where = { dating_profile_id: profile.dating_profile_id };
      const media = await DatingMedia.findOne({ where: { ...where, media_id: mediaId }, transaction });
      if (!media) throw ApiError.notFound('Không tìm thấy ảnh hoặc video.');
      await DatingMedia.update({ is_primary: false }, { where: { ...where, media_id: { [Op.ne]: mediaId } }, transaction });
      if (!media.is_primary) await media.update({ is_primary: true }, { transaction });
      return formatMedia(media);
    });
  }

  static async getPreferences(userId) {
    const profile = await requireDatingProfile(userId);
    const [preference] = await DatingPreference.findOrCreate({
      where: { dating_profile_id: profile.dating_profile_id }, defaults: DEFAULT_PREFERENCES,
    });
    return formatPreferences(preference);
  }

  static async updatePreferences(userId, payload) {
    return withUserPair(userId, userId, async transaction => {
      const profile = await requireDatingProfile(userId, { transaction });
      const [preference] = await DatingPreference.findOrCreate({
        where: { dating_profile_id: profile.dating_profile_id }, defaults: DEFAULT_PREFERENCES, transaction,
      });
      const updates = {};
      for (const field of Object.keys(DEFAULT_PREFERENCES)) {
        if (payload[field] !== undefined) updates[field] = payload[field];
      }
      if ((updates.min_age ?? preference.min_age) > (updates.max_age ?? preference.max_age)) {
        throw ApiError.badRequest('Tuổi tối đa phải lớn hơn hoặc bằng tuổi tối thiểu.');
      }
      if ((updates.distance_filter_enabled ?? preference.distance_filter_enabled) && !isRegionCode(profile.region_code)) {
        throw ApiError.badRequest('Lưu khu vực Hẹn hò trước khi bật lọc khoảng cách.');
      }
      if (Object.keys(updates).length) await preference.update(updates, { transaction });
      return formatPreferences(preference);
    });
  }
}

module.exports = DatingProfileService;
