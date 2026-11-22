const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const DatingPreference = sequelize.define('DatingPreference', {
    pref_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    dating_profile_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    min_age: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    max_age: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    preferred_gender: {
      type: DataTypes.ENUM('MALE', 'FEMALE', 'OTHER', 'ANY'),
      defaultValue: 'ANY',
    },
    max_distance_km: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    distance_filter_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  }, {
    tableName: 'dating_preferences',
    schema: 'dating',
    timestamps: true,
    underscored: true,
  });

  DatingPreference.associate = (models) => {
    DatingPreference.belongsTo(models.DatingProfile, { foreignKey: 'dating_profile_id', as: 'datingProfile' });
  };

  return DatingPreference;
};
