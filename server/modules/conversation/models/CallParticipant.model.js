const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CallParticipant = sequelize.define('CallParticipant', {
    participant_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    call_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    joined_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    left_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    tableName: 'call_participants',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  CallParticipant.associate = (models) => {
    CallParticipant.belongsTo(models.CallLog, { foreignKey: 'call_id', as: 'callLog' });
    CallParticipant.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return CallParticipant;
};
