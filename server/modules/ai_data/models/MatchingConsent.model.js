const { DataTypes } = require('sequelize');

module.exports = sequelize => sequelize.define('MatchingConsent', {
  user_id: { type: DataTypes.STRING(50), primaryKey: true, allowNull: false },
  scope: { type: DataTypes.STRING(40), primaryKey: true, allowNull: false },
  granted: { type: DataTypes.BOOLEAN, allowNull: false },
  epoch: { type: DataTypes.INTEGER, allowNull: false },
  granted_at: { type: DataTypes.DATE, allowNull: true },
}, {
  schema: 'ai_data',
  tableName: 'matching_consents',
  timestamps: true,
  underscored: true,
});
