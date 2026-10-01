'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS notification;');

    // notifications
    await queryInterface.createTable(
      { tableName: 'notifications', schema: 'notification' },
      {
        notification_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        recipient_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        sender_id: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        type: {
          type: Sequelize.ENUM(
            'FRIEND_REQUEST', 'FRIEND_ACCEPT', 'POST_LIKE', 'POST_COMMENT',
            'COMMENT_LIKE', 'POST_SHARE', 'DATING_MATCH', 'MESSAGE',
            'CALL', 'SYSTEM'
          ),
          allowNull: false,
        },
        title: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        body: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        data: {
          type: Sequelize.JSONB,
          allowNull: true,
        },
        is_read: {
          type: Sequelize.BOOLEAN,
          defaultValue: false,
        },
        created_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
        updated_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
      }
    );

    // user_notification_settings
    await queryInterface.createTable(
      { tableName: 'user_notification_settings', schema: 'notification' },
      {
        setting_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
        },
        push_enabled: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        email_enabled: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        friend_requests: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        messages: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        post_likes: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        post_comments: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        dating_matches: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        created_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
        updated_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
      }
    );

    // user_device_tokens
    await queryInterface.createTable(
      { tableName: 'user_device_tokens', schema: 'notification' },
      {
        token_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        device_token: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        platform: {
          type: Sequelize.ENUM('IOS', 'ANDROID', 'WEB'),
          allowNull: false,
        },
        is_active: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        created_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
        updated_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
      }
    );

    // notification_delivery_logs
    await queryInterface.createTable(
      { tableName: 'notification_delivery_logs', schema: 'notification' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        notification_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'notifications', schema: 'notification' }, key: 'notification_id' },
          onDelete: 'CASCADE',
        },
        channel: {
          type: Sequelize.ENUM('PUSH', 'EMAIL', 'IN_APP'),
          allowNull: false,
        },
        status: {
          type: Sequelize.ENUM('PENDING', 'SENT', 'FAILED'),
          defaultValue: 'PENDING',
        },
        sent_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        error_message: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
        updated_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'notification_delivery_logs', schema: 'notification' });
    await queryInterface.dropTable({ tableName: 'user_device_tokens', schema: 'notification' });
    await queryInterface.dropTable({ tableName: 'user_notification_settings', schema: 'notification' });
    await queryInterface.dropTable({ tableName: 'notifications', schema: 'notification' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS notification."enum_notifications_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS notification."enum_user_device_tokens_platform";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS notification."enum_notification_delivery_logs_channel";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS notification."enum_notification_delivery_logs_status";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS notification CASCADE;');
  },
};
