const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Account = sequelize.define('Account', {
    account_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    username: {
      type: DataTypes.STRING(50),
      unique: true,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(255),
      unique: true,
      allowNull: false,
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('USER', 'ADMIN'),
      defaultValue: 'USER',
      allowNull: false,
    },
    is_email_verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    auth_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  }, {
    tableName: 'accounts',
    schema: 'account',
    timestamps: true,
    underscored: true,
  });

  Account.associate = (models) => {
    Account.hasOne(models.User, { foreignKey: 'account_id', as: 'user' });
    Account.hasOne(models.AdminProfile, { foreignKey: 'account_id', as: 'adminProfile' });
    Account.hasMany(models.UserVerification, { foreignKey: 'account_id', as: 'verifications' });
    Account.hasMany(models.RefreshToken, { foreignKey: 'account_id', as: 'refreshTokens' });
    Account.hasMany(models.OauthProvider, { foreignKey: 'account_id', as: 'oauthProviders' });
  };

  return Account;
};
