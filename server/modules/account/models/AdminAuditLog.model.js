const { DataTypes: T } = require('sequelize');

module.exports = sequelize => {
  const Log = sequelize.define('AdminAuditLog', {
    log_id: { type: T.STRING(50), primaryKey: true, defaultValue: T.UUIDV4 },
    actor_account_id: T.STRING(50), action: T.STRING(50), target_type: T.STRING(32),
    target_id: T.STRING(50), action_id: T.STRING(50), request_id: T.STRING(50),
    before_state: T.JSONB, after_state: T.JSONB,
  }, { schema: 'account', tableName: 'admin_audit_logs', createdAt: 'created_at', updatedAt: false });
  Log.associate = m => {
    Log.belongsTo(m.Account, { as: 'actor', foreignKey: 'actor_account_id' });
    Log.belongsTo(m.ModerationAction, { as: 'decision', foreignKey: 'action_id' });
  };
  return Log;
};
