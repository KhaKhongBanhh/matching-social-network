const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Message = sequelize.define('Message', {
    message_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    conversation_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    sender_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    client_message_id: {
      type: DataTypes.STRING(36),
      allowNull: true,
    },
    media_fingerprint: { type: DataTypes.STRING(64), allowNull: true },
    text_send_hash: { type: DataTypes.STRING(64), allowNull: true },
    edit_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    edited_at: { type: DataTypes.DATE, allowNull: true },
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM('TEXT', 'IMAGE', 'VIDEO', 'FILE', 'AUDIO', 'SYSTEM'),
      defaultValue: 'TEXT',
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    moderation_status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'SAFE',
    },
    moderation_label: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    moderation_score: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
    moderation_warning: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  }, {
    tableName: 'messages',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  Message.associate = (models) => {
    Message.belongsTo(models.Conversation, { foreignKey: 'conversation_id', as: 'conversation' });
    Message.belongsTo(models.User, { foreignKey: 'sender_id', as: 'sender' });
    Message.hasMany(models.MessageReadReceipt, { foreignKey: 'message_id', as: 'readReceipts' });
    Message.hasMany(models.MessageAttachment, { foreignKey: 'message_id', as: 'attachments' });
  };

  return Message;
};
