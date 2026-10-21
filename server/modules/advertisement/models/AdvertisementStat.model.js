const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdvertisementStat = sequelize.define('AdvertisementStat', {
    stat_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    ad_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    impressions: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
    },
    clicks: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
    },
    spend: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
    },
  }, {
    tableName: 'advertisement_stats',
    schema: 'advertisement',
    timestamps: true,
    underscored: true,
  });

  AdvertisementStat.associate = (models) => {
    AdvertisementStat.belongsTo(models.Advertisement, { foreignKey: 'ad_id', as: 'advertisement' });
  };

  return AdvertisementStat;
};
