const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SentimentAnalysisLog = sequelize.define('SentimentAnalysisLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    content_type: { type: DataTypes.STRING(50), allowNull: false },
    content_id: { type: DataTypes.STRING(50), allowNull: false },
    sentiment: {
      type: DataTypes.ENUM('POSITIVE', 'NEUTRAL', 'NEGATIVE'),
      allowNull: false,
    },
    score: { type: DataTypes.FLOAT, allowNull: true },
  }, {
    tableName: 'sentiment_analysis_logs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return SentimentAnalysisLog;
};
