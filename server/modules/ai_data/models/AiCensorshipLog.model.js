const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AiCensorshipLog = sequelize.define('AiCensorshipLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    content_type: { type: DataTypes.STRING(50), allowNull: false },
    content_id: { type: DataTypes.STRING(50), allowNull: false },
    user_id: { type: DataTypes.STRING(50), allowNull: true },
    result: {
      type: DataTypes.ENUM('SAFE', 'FLAGGED', 'BLOCKED'),
      allowNull: false,
    },
    confidence: { type: DataTypes.FLOAT, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: true },
  }, {
    tableName: 'ai_censorship_logs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return AiCensorshipLog;
};
