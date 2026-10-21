const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserNotificationSetting = sequelize.define('UserNotificationSetting', {
    setting_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    push_enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    email_enabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    friend_requests: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    messages: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    post_likes: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    post_comments: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    dating_matches: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  }, {
    tableName: 'user_notification_settings',
    schema: 'notification',
    timestamps: true,
    underscored: true,
  });

  UserNotificationSetting.associate = (models) => {
    UserNotificationSetting.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return UserNotificationSetting;
};
