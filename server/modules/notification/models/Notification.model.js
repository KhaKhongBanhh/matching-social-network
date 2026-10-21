const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Notification = sequelize.define('Notification', {
    notification_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    recipient_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    sender_id: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM(
        'FRIEND_REQUEST', 'FRIEND_ACCEPT', 'POST_LIKE', 'POST_COMMENT',
        'COMMENT_LIKE', 'POST_SHARE', 'DATING_MATCH', 'MESSAGE',
        'CALL', 'SYSTEM'
      ),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    body: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    data: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    is_read: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  }, {
    tableName: 'notifications',
    schema: 'notification',
    timestamps: true,
    underscored: true,
  });

  Notification.associate = (models) => {
    Notification.belongsTo(models.User, { foreignKey: 'recipient_id', as: 'recipient' });
    Notification.belongsTo(models.User, { foreignKey: 'sender_id', as: 'sender' });
    Notification.hasMany(models.NotificationDeliveryLog, { foreignKey: 'notification_id', as: 'deliveryLogs' });
  };

  return Notification;
};
