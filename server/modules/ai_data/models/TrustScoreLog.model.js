const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TrustScoreLog = sequelize.define('TrustScoreLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: false },
    delta: { type: DataTypes.FLOAT, allowNull: false },
    reason: { type: DataTypes.TEXT, allowNull: true },
  }, {
    tableName: 'trust_score_logs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return TrustScoreLog;
};
