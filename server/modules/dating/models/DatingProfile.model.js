const { DataTypes } = require('sequelize');
const { datingCatalog } = require('../helpers/datingCatalog');

module.exports = (sequelize) => {
  const DatingProfile = sequelize.define('DatingProfile', {
    dating_profile_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    bio: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    region_code: { type: DataTypes.STRING(2), allowNull: true },
    dating_goal: { type: DataTypes.STRING(50), allowNull: true },
    interest_tags: { type: DataTypes.ARRAY(DataTypes.STRING(50)), allowNull: false, defaultValue: [] },
    interest_taxonomy_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: datingCatalog.taxonomy_version },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  }, {
    tableName: 'dating_profiles',
    schema: 'dating',
    timestamps: true,
    underscored: true,
  });

  DatingProfile.associate = (models) => {
    DatingProfile.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    DatingProfile.hasMany(models.DatingMedia, { foreignKey: 'dating_profile_id', as: 'media' });
    DatingProfile.hasOne(models.DatingPreference, { foreignKey: 'dating_profile_id', as: 'preference' });
  };

  return DatingProfile;
};
