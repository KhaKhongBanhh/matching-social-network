const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Advertisement = sequelize.define('Advertisement', {
    ad_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    advertiser_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    media_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    landing_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'ENDED', 'REJECTED'),
      defaultValue: 'DRAFT',
    },
    budget: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
  }, {
    tableName: 'advertisements',
    schema: 'advertisement',
    timestamps: true,
    underscored: true,
  });

  Advertisement.associate = (models) => {
    Advertisement.belongsTo(models.User, { foreignKey: 'advertiser_id', as: 'advertiser' });
    Advertisement.hasOne(models.AdvertisementTargeting, { foreignKey: 'ad_id', as: 'targeting' });
    Advertisement.hasOne(models.AdvertisementStat, { foreignKey: 'ad_id', as: 'stats' });
    Advertisement.hasMany(models.AdvertisementImpression, { foreignKey: 'ad_id', as: 'impressions' });
  };

  return Advertisement;
};
