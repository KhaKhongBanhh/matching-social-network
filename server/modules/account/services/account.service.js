const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');

const { Account, User, UserProfile } = models;
const { Friendship } = models;
const { UserBlock } = models;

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
  static async updateAvatar(userId, avatarUrl) {
    const user = await User.findByPk(userId);
    if (!user) {
      throw ApiError.notFound('User không tồn tại');
    }

    await user.update({ avatar_url: avatarUrl });

    return { avatar_url: user.avatar_url };
  }

  /**
   * Cập nhật cover
   */
  static async updateCover(userId, coverUrl) {
    const user = await User.findByPk(userId);
    if (!user) {
      throw ApiError.notFound('User không tồn tại');
    }

    await user.update({ cover_url: coverUrl });

    return { cover_url: user.cover_url };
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
    // Kiểm tra block status
    if (currentUserId) {
      const block = await UserBlock.findOne({
        where: {
          [require('sequelize').Op.or]: [
            { blocker_id: currentUserId, blocked_id: targetUserId },
            { blocker_id: targetUserId, blocked_id: currentUserId },
          ],
        },
      });

      if (block) {
        throw ApiError.notFound('Không tìm thấy người dùng');
      }
    }

    const user = await User.findByPk(targetUserId, {
      include: [
        { model: Account, as: 'account', attributes: ['username', 'role'] },
        { model: UserProfile, as: 'profile' },
      ],
    });

    if (!user) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }

    const privacyLevel = user.profile ? user.profile.privacy_level : 'PUBLIC';

    // Thông tin cơ bản luôn trả về
    const basicInfo = {
      user_id: user.user_id,
      full_name: user.full_name,
      avatar_url: user.avatar_url,
      username: user.account ? user.account.username : null,
    };

    if (privacyLevel === 'PRIVATE') {
      return basicInfo;
    }

    if (privacyLevel === 'FRIENDS') {
      // Kiểm tra friendship
      let isFriend = false;
      if (currentUserId) {
        const friendship = await Friendship.findOne({
          where: {
            [require('sequelize').Op.or]: [
              { user_id_1: currentUserId, user_id_2: targetUserId },
              { user_id_1: targetUserId, user_id_2: currentUserId },
            ],
          },
        });
        isFriend = !!friendship;
      }

      if (!isFriend) {
        return { ...basicInfo, bio: user.bio };
      }
    }

    // PUBLIC hoặc là bạn bè -> trả đầy đủ
    return {
      ...basicInfo,
      date_of_birth: user.date_of_birth,
      gender: user.gender,
      cover_url: user.cover_url,
      bio: user.bio,
      location: user.location,
      website: user.website,
      profile: user.profile ? {
        relationship_status: user.profile.relationship_status,
        education: user.profile.education,
        work: user.profile.work,
        interests: user.profile.interests,
        privacy_level: user.profile.privacy_level,
      } : null,
    };
  }
}

module.exports = AccountService;
