const { sequelize, models } = require('../../../utils/modelRegistry');
const { saveFile, deleteFile } = require('../../../utils/fileStorage');
const ApiError = require('../../../utils/ApiError');
const { managedFolder, isManagedImage, normalizeProfileImage } = require('../helpers/profileImage.helper');
const { User } = models;

class ProfileMediaService {
  static async replace(userId, kind, file) {
    if (typeof userId !== 'string' || !userId) throw ApiError.notFound('Hồ sơ không tồn tại.');
    // Validates kind, hashes IDs for a safe, user-specific directory.
    const folder = managedFolder(userId, kind);
    const field = `${kind}_url`;
    if (!await User.findByPk(userId, { attributes: ['user_id'] })) throw ApiError.notFound('Hồ sơ không tồn tại.');
    let saved = null;
    if (file !== null) {
      const buffer = await normalizeProfileImage(file, kind);
      saved = await saveFile({ buffer, mimetype: 'image/webp', originalname: 'profile.webp' }, folder);
    }
    let previous;
    try {
      previous = await sequelize.transaction(async transaction => {
        const user = await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!user) throw ApiError.notFound('Hồ sơ không tồn tại.');
        const old = user[field];
        await user.update({ [field]: saved?.url || null }, { transaction });
        return old;
      });
    } catch (error) {
      if (saved) await deleteFile(saved.url);
      throw error;
    }
    // Only delete our own managed slot. Never unlink seed/shared/external/legacy URLs.
    if (isManagedImage(previous, userId, kind)) await deleteFile(previous);
    return { user_id: userId, [field]: saved?.url || null };
  }
}
module.exports = ProfileMediaService;
