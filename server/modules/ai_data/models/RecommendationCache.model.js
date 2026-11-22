const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const RecommendationCache = sequelize.define('RecommendationCache', {
    cache_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: false },
    type: { type: DataTypes.STRING(50), allowNull: false },
    recommendations: { type: DataTypes.JSONB, allowNull: true },
    expires_at: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: 'recommendation_caches',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return RecommendationCache;
};
