const { DataTypes: T } = require('sequelize');

module.exports = sequelize => {
  const Action = sequelize.define('ModerationAction', {
    action_id: { type: T.STRING(50), primaryKey: true, defaultValue: T.UUIDV4 },
    actor_account_id: T.STRING(50), subject_account_id: T.STRING(50),
    target_type: T.STRING(32), target_id: T.STRING(50), action: T.STRING(32),
    reason: T.TEXT, report_id: T.STRING(50), expires_at: T.DATE,
    reversed_at: T.DATE, reversed_by: T.STRING(50), reversal_reason: T.TEXT,
  }, { schema: 'account', tableName: 'moderation_actions', createdAt: 'created_at', updatedAt: false });
  Action.associate = m => {
    Action.belongsTo(m.Account, { as: 'actor', foreignKey: 'actor_account_id' });
    Action.belongsTo(m.Account, { as: 'subject', foreignKey: 'subject_account_id' });
    Action.belongsTo(m.Account, { as: 'reversedBy', foreignKey: 'reversed_by' });
    Action.belongsTo(m.UserReport, { as: 'report', foreignKey: 'report_id' });
    Action.hasMany(m.AppealRequest, { as: 'appeals', foreignKey: 'action_id' });
    Action.hasMany(m.AdminAuditLog, { as: 'logs', foreignKey: 'action_id' });
  };
  return Action;
};
