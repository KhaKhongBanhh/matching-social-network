const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserDeviceToken = sequelize.define('UserDeviceToken', {
    token_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    device_token: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    platform: {
      type: DataTypes.ENUM('IOS', 'ANDROID', 'WEB'),
      allowNull: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  }, {
    tableName: 'user_device_tokens',
    schema: 'notification',
    timestamps: true,
    underscored: true,
  });

  UserDeviceToken.associate = (models) => {
    UserDeviceToken.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return UserDeviceToken;
};
