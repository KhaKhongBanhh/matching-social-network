const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const NotificationDeliveryLog = sequelize.define('NotificationDeliveryLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    notification_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    channel: {
      type: DataTypes.ENUM('PUSH', 'EMAIL', 'IN_APP'),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('PENDING', 'SENT', 'FAILED'),
      defaultValue: 'PENDING',
    },
    sent_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    error_message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'notification_delivery_logs',
    schema: 'notification',
    timestamps: true,
    underscored: true,
  });

  NotificationDeliveryLog.associate = (models) => {
    NotificationDeliveryLog.belongsTo(models.Notification, { foreignKey: 'notification_id', as: 'notification' });
  };

  return NotificationDeliveryLog;
};
