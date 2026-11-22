const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserVerification = sequelize.define('UserVerification', {
    verification_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    account_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('EMAIL', 'PHONE', 'PASSWORD_RESET'),
      allowNull: false,
    },
    token: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    is_used: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    tableName: 'user_verifications',
    schema: 'account',
    timestamps: true,
    underscored: true,
  });

  UserVerification.associate = (models) => {
    UserVerification.belongsTo(models.Account, { foreignKey: 'account_id', as: 'account' });
  };

  return UserVerification;
};
