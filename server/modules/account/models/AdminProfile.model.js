const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdminProfile = sequelize.define('AdminProfile', {
    admin_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    account_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    department: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    permissions: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
  }, {
    tableName: 'admin_profiles',
    schema: 'account',
    timestamps: true,
    underscored: true,
  });

  AdminProfile.associate = (models) => {
    AdminProfile.belongsTo(models.Account, { foreignKey: 'account_id', as: 'account' });
  };

  return AdminProfile;
};
