const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdvertisementTargeting = sequelize.define('AdvertisementTargeting', {
    targeting_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    ad_id: {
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
    genders: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    locations: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    interests: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
  }, {
    tableName: 'advertisement_targeting',
    schema: 'advertisement',
    timestamps: true,
    underscored: true,
  });

  AdvertisementTargeting.associate = (models) => {
    AdvertisementTargeting.belongsTo(models.Advertisement, { foreignKey: 'ad_id', as: 'advertisement' });
  };

  return AdvertisementTargeting;
};
