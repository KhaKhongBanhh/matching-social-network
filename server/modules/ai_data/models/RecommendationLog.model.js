const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const RecommendationLog = sequelize.define('RecommendationLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: false },
    recommended_id: { type: DataTypes.STRING(50), allowNull: false },
    type: { type: DataTypes.STRING(50), allowNull: false },
    score: { type: DataTypes.FLOAT, allowNull: true },
    is_clicked: { type: DataTypes.BOOLEAN, defaultValue: false },
  }, {
    tableName: 'recommendation_logs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return RecommendationLog;
};
