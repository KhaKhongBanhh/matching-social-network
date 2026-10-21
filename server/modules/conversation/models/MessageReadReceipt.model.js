const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MessageReadReceipt = sequelize.define('MessageReadReceipt', {
    receipt_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    message_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    read_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'message_read_receipts',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  MessageReadReceipt.associate = (models) => {
    MessageReadReceipt.belongsTo(models.Message, { foreignKey: 'message_id', as: 'message' });
    MessageReadReceipt.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return MessageReadReceipt;
};
