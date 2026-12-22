const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const OauthProvider = sequelize.define('OauthProvider', {
    oauth_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    account_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    provider: {
      type: DataTypes.ENUM('GOOGLE', 'FACEBOOK', 'GITHUB'),
      allowNull: false,
    },
    provider_user_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    access_token: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'oauth_providers',
    schema: 'auth',
    timestamps: true,
    underscored: true,
    indexes: [{ name: 'uq_oauth_provider_subject', unique: true, fields: ['provider', 'provider_user_id'] }],
  });

  OauthProvider.associate = (models) => {
    OauthProvider.belongsTo(models.Account, { foreignKey: 'account_id', as: 'account' });
  };

  return OauthProvider;
};
