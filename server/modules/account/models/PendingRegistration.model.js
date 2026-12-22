const { DataTypes } = require('sequelize');

module.exports = sequelize => sequelize.define('PendingRegistration', {
  email: { type: DataTypes.STRING(255), primaryKey: true, allowNull: false },
  code_hash: { type: DataTypes.STRING(64), allowNull: false },
  attempts: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
  ticket_hash: { type: DataTypes.STRING(64), unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
}, { schema: 'account', tableName: 'pending_registrations', timestamps: false });
