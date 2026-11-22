const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const DatingMedia = sequelize.define('DatingMedia', {
    media_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    dating_profile_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('IMAGE', 'VIDEO'),
      allowNull: false,
    },
    is_primary: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  }, {
    tableName: 'dating_media',
    schema: 'dating',
    timestamps: true,
    underscored: true,
  });

  DatingMedia.associate = (models) => {
    DatingMedia.belongsTo(models.DatingProfile, { foreignKey: 'dating_profile_id', as: 'datingProfile' });
  };

  return DatingMedia;
};
