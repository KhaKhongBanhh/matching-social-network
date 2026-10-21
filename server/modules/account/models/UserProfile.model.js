const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserProfile = sequelize.define('UserProfile', {
    profile_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    phone_number: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    relationship_status: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    education: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    work: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    interests: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    privacy_level: {
      type: DataTypes.ENUM('PUBLIC', 'FRIENDS', 'PRIVATE'),
      defaultValue: 'PUBLIC',
    },
  }, {
    tableName: 'user_profiles',
    schema: 'account',
    timestamps: true,
    underscored: true,
  });

  UserProfile.associate = (models) => {
    UserProfile.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return UserProfile;
};
