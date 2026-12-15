const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AppealRequest = sequelize.define('AppealRequest', {
    appeal_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: false },
    report_id: { type: DataTypes.STRING(50), allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: false },
    status: {
      type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'),
      defaultValue: 'PENDING',
    },
    reviewed_by: { type: DataTypes.STRING(50), allowNull: true },
    reviewed_at: DataTypes.DATE,
    decision_reason: DataTypes.TEXT,
    action_id: DataTypes.STRING(50),
  }, {
    tableName: 'appeal_requests',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  AppealRequest.associate = (models) => {
    AppealRequest.belongsTo(models.Account, { as: 'reviewer', foreignKey: 'reviewed_by' });
    AppealRequest.belongsTo(models.ModerationAction, { as: 'decision', foreignKey: 'action_id' });
    AppealRequest.belongsTo(models.UserReport, { foreignKey: 'report_id', as: 'report' });
  };

  return AppealRequest;
};
