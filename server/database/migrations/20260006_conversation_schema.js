'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS conversation;');

    // conversations
    await queryInterface.createTable(
      { tableName: 'conversations', schema: 'conversation' },
      {
        conversation_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        type: {
          type: Sequelize.ENUM('DIRECT', 'GROUP'),
          defaultValue: 'DIRECT',
          allowNull: false,
        },
        name: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        avatar_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        created_by: {
          type: Sequelize.STRING(50),
          allowNull: false,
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

    // conversation_members
    await queryInterface.createTable(
      { tableName: 'conversation_members', schema: 'conversation' },
      {
        member_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        conversation_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'conversations', schema: 'conversation' }, key: 'conversation_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        role: {
          type: Sequelize.ENUM('ADMIN', 'MEMBER'),
          defaultValue: 'MEMBER',
        },
        joined_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
        },
        cleared_at: {
          type: Sequelize.DATE,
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

    // messages
    await queryInterface.createTable(
      { tableName: 'messages', schema: 'conversation' },
      {
        message_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        conversation_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'conversations', schema: 'conversation' }, key: 'conversation_id' },
          onDelete: 'CASCADE',
        },
        sender_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        content: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        type: {
          type: Sequelize.ENUM('TEXT', 'IMAGE', 'VIDEO', 'FILE', 'AUDIO', 'SYSTEM'),
          defaultValue: 'TEXT',
        },
        is_deleted: {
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

    // message_read_receipts
    await queryInterface.createTable(
      { tableName: 'message_read_receipts', schema: 'conversation' },
      {
        receipt_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        message_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'messages', schema: 'conversation' }, key: 'message_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        read_at: {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW,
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

    // message_attachments
    await queryInterface.createTable(
      { tableName: 'message_attachments', schema: 'conversation' },
      {
        attachment_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        message_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'messages', schema: 'conversation' }, key: 'message_id' },
          onDelete: 'CASCADE',
        },
        url: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        file_name: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        file_size: {
          type: Sequelize.BIGINT,
          allowNull: true,
        },
        mime_type: {
          type: Sequelize.STRING(100),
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

    // call_logs
    await queryInterface.createTable(
      { tableName: 'call_logs', schema: 'conversation' },
      {
        call_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        conversation_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'conversations', schema: 'conversation' }, key: 'conversation_id' },
          onDelete: 'CASCADE',
        },
        caller_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        type: {
          type: Sequelize.ENUM('AUDIO', 'VIDEO'),
          allowNull: false,
        },
        status: {
          type: Sequelize.ENUM('MISSED', 'ANSWERED', 'DECLINED', 'ENDED'),
          allowNull: false,
        },
        duration_seconds: {
          type: Sequelize.INTEGER,
          defaultValue: 0,
        },
        started_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        ended_at: {
          type: Sequelize.DATE,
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

    // call_participants
    await queryInterface.createTable(
      { tableName: 'call_participants', schema: 'conversation' },
      {
        participant_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        call_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'call_logs', schema: 'conversation' }, key: 'call_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        joined_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        left_at: {
          type: Sequelize.DATE,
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
    await queryInterface.dropTable({ tableName: 'call_participants', schema: 'conversation' });
    await queryInterface.dropTable({ tableName: 'call_logs', schema: 'conversation' });
    await queryInterface.dropTable({ tableName: 'message_attachments', schema: 'conversation' });
    await queryInterface.dropTable({ tableName: 'message_read_receipts', schema: 'conversation' });
    await queryInterface.dropTable({ tableName: 'messages', schema: 'conversation' });
    await queryInterface.dropTable({ tableName: 'conversation_members', schema: 'conversation' });
    await queryInterface.dropTable({ tableName: 'conversations', schema: 'conversation' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS conversation."enum_conversations_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS conversation."enum_conversation_members_role";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS conversation."enum_messages_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS conversation."enum_call_logs_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS conversation."enum_call_logs_status";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS conversation CASCADE;');
  },
};
