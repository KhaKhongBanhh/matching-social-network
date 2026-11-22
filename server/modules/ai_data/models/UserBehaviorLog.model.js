const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserBehaviorLog = sequelize.define('UserBehaviorLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: false },
    action: { type: DataTypes.STRING(100), allowNull: false },
    entity_type: { type: DataTypes.STRING(50), allowNull: true },
    entity_id: { type: DataTypes.STRING(50), allowNull: true },
    metadata: { type: DataTypes.JSONB, allowNull: true },
  }, {
    tableName: 'user_behavior_logs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return UserBehaviorLog;
};
