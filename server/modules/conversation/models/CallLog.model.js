const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CallLog = sequelize.define('CallLog', {
    call_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    conversation_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    caller_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('AUDIO', 'VIDEO'),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('MISSED', 'ANSWERED', 'DECLINED', 'ENDED'),
      allowNull: false,
    },
    duration_seconds: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    started_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    ended_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    tableName: 'call_logs',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  CallLog.associate = (models) => {
    CallLog.belongsTo(models.Conversation, { foreignKey: 'conversation_id', as: 'conversation' });
    CallLog.belongsTo(models.User, { foreignKey: 'caller_id', as: 'caller' });
    CallLog.hasMany(models.CallParticipant, { foreignKey: 'call_id', as: 'participants' });
  };

  return CallLog;
};
