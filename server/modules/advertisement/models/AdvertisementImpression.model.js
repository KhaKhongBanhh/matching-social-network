const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AdvertisementImpression = sequelize.define('AdvertisementImpression', {
    impression_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    ad_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    is_clicked: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    shown_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'advertisement_impressions',
    schema: 'advertisement',
    timestamps: true,
    underscored: true,
  });

  AdvertisementImpression.associate = (models) => {
    AdvertisementImpression.belongsTo(models.Advertisement, { foreignKey: 'ad_id', as: 'advertisement' });
    AdvertisementImpression.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return AdvertisementImpression;
};
