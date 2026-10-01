'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS friend;');

    // friend_requests
    await queryInterface.createTable(
      { tableName: 'friend_requests', schema: 'friend' },
      {
        request_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        sender_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        receiver_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        status: {
          type: Sequelize.ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'),
          defaultValue: 'PENDING',
          allowNull: false,
        },
        message: {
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

    // friendships
    await queryInterface.createTable(
      { tableName: 'friendships', schema: 'friend' },
      {
        friendship_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id_1: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        user_id_2: {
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

    // user_blocks
    await queryInterface.createTable(
      { tableName: 'user_blocks', schema: 'friend' },
      {
        block_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        blocker_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        blocked_id: {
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'user_blocks', schema: 'friend' });
    await queryInterface.dropTable({ tableName: 'friendships', schema: 'friend' });
    await queryInterface.dropTable({ tableName: 'friend_requests', schema: 'friend' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS friend."enum_friend_requests_status";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS friend CASCADE;');
  },
};
