const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const ProfileMediaService = require('./profileMedia.service');
const { withUserPair, readRelationship } = require('../../friend/helpers/friend.helper');

const { Account, User, UserProfile } = models;

class AccountService {
  /**
   * Lấy thông tin profile của mình
   */
  static async getMyProfile(accountId) {
    const account = await Account.findByPk(accountId, {
      attributes: { exclude: ['password_hash'] },
      include: [
        {
          model: User,
          as: 'user',
          include: [
            { model: UserProfile, as: 'profile' },
          ],
        },
      ],
    });

    if (!account) {
      throw ApiError.notFound('Tài khoản không tồn tại');
    }

    return {
      account: {
        account_id: account.account_id,
        username: account.username,
        email: account.email,
        role: account.role,
        is_email_verified: account.is_email_verified,
      },
      user: account.user ? {
        user_id: account.user.user_id,
        full_name: account.user.full_name,
        date_of_birth: account.user.date_of_birth,
        gender: account.user.gender,
        avatar_url: account.user.avatar_url,
        cover_url: account.user.cover_url,
        bio: account.user.bio,
        location: account.user.location,
        website: account.user.website,
      } : null,
      profile: account.user && account.user.profile ? {
        phone_number: account.user.profile.phone_number,
        relationship_status: account.user.profile.relationship_status,
        education: account.user.profile.education,
        work: account.user.profile.work,
        interests: account.user.profile.interests,
        privacy_level: account.user.profile.privacy_level,
      } : null,
    };
  }

  /**
   * Cập nhật thông tin user
   */
  static async updateUser(userId, data) {
    const user = await User.findByPk(userId);
    if (!user) {
      throw ApiError.notFound('User không tồn tại');
    }

    const allowedFields = ['full_name', 'date_of_birth', 'gender', 'bio', 'location', 'website'];
    const updateData = {};

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        updateData[field] = data[field];
      }
    }

    await user.update(updateData);

    return {
      user_id: user.user_id,
      full_name: user.full_name,
      date_of_birth: user.date_of_birth,
      gender: user.gender,
      avatar_url: user.avatar_url,
      cover_url: user.cover_url,
      bio: user.bio,
      location: user.location,
      website: user.website,
    };
  }

  /**
   * Cập nhật avatar
   */
  static async updateAvatar(userId, file) {
    return ProfileMediaService.replace(userId, 'avatar', file);
  }

  /**
   * Cập nhật cover
   */
  static async updateCover(userId, file) {
    return ProfileMediaService.replace(userId, 'cover', file);
  }

  /**
   * Cập nhật profile mở rộng
   */
  static async updateProfile(userId, data) {
    const profile = await UserProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      throw ApiError.notFound('Profile không tồn tại');
    }

    const allowedFields = ['phone_number', 'relationship_status', 'education', 'work', 'interests'];
    const updateData = {};

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        updateData[field] = data[field];
      }
    }

    await profile.update(updateData);

    return {
      user_id: profile.user_id,
      phone_number: profile.phone_number,
      relationship_status: profile.relationship_status,
      education: profile.education,
      work: profile.work,
      interests: profile.interests,
      privacy_level: profile.privacy_level,
    };
  }

  /**
   * Cập nhật cài đặt riêng tư
   */
  static async updatePrivacy(userId, privacyLevel) {
    const profile = await UserProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      throw ApiError.notFound('Profile không tồn tại');
    }

    await profile.update({ privacy_level: privacyLevel });

    return { privacy_level: profile.privacy_level };
  }

  /**
   * Xem trang cá nhân của user khác
   */
  static async getUserProfile(targetUserId, currentUserId) {
    return withUserPair(currentUserId, targetUserId, async transaction => {
      const relationship = await readRelationship(currentUserId, targetUserId, { transaction });
      if (relationship.status === 'BLOCKED') throw ApiError.notFound('Không tìm thấy người dùng');
      const user = await User.findByPk(targetUserId, {
        attributes: ['user_id', 'full_name', 'avatar_url', 'cover_url', 'date_of_birth', 'gender', 'bio', 'location', 'website'],
        include: [
          { model: Account, as: 'account', attributes: ['username'] },
          { model: UserProfile, as: 'profile', attributes: ['relationship_status', 'education', 'work', 'interests', 'privacy_level'] },
        ], transaction,
      });
      const privacy = user.profile?.privacy_level || 'PUBLIC';
      const details = relationship.status === 'SELF' || privacy === 'PUBLIC' || (privacy === 'FRIENDS' && relationship.status === 'FRIENDS');
      const bio = details || privacy === 'FRIENDS';
      const result = {
        user_id: user.user_id, full_name: user.full_name, avatar_url: user.avatar_url, username: user.account?.username ?? null,
        visibility: { can_view_details: details, can_view_bio: bio }, relationship,
      };
      if (bio) result.bio = user.bio;
      if (!details) return result;
      return {
        ...result, date_of_birth: user.date_of_birth, gender: user.gender, cover_url: user.cover_url,
        location: user.location, website: user.website,
        profile: user.profile ? {
          relationship_status: user.profile.relationship_status, education: user.profile.education,
          work: user.profile.work, interests: user.profile.interests, privacy_level: user.profile.privacy_level,
        } : null,
      };
    }, true);
  }
}

module.exports = AccountService;
