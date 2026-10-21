const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MessageAttachment = sequelize.define('MessageAttachment', {
    attachment_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    message_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    file_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_size: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    mime_type: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
  }, {
    tableName: 'message_attachments',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  MessageAttachment.associate = (models) => {
    MessageAttachment.belongsTo(models.Message, { foreignKey: 'message_id', as: 'message' });
  };

  return MessageAttachment;
};
