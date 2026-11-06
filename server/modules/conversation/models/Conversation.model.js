const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Conversation = sequelize.define('Conversation', {
    conversation_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    type: {
      type: DataTypes.ENUM('DIRECT', 'GROUP'),
      defaultValue: 'DIRECT',
      allowNull: false,
    },
    client_creation_id: { type: DataTypes.STRING(36), allowNull: true },
    creation_fingerprint: { type: DataTypes.STRING(64), allowNull: true },
    dating_match_id: { type: DataTypes.STRING(50), allowNull: true },
    name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    avatar_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_by: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
  }, {
    tableName: 'conversations',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  Conversation.associate = (models) => {
    Conversation.belongsTo(models.User, { foreignKey: 'created_by', as: 'creator' });
    Conversation.hasMany(models.ConversationMember, { foreignKey: 'conversation_id', as: 'members' });
    Conversation.hasMany(models.Message, { foreignKey: 'conversation_id', as: 'messages' });
    Conversation.hasMany(models.CallLog, { foreignKey: 'conversation_id', as: 'callLogs' });
  };

  return Conversation;
};
