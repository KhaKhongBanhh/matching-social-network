'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS auth;');

    // refresh_tokens
    await queryInterface.createTable(
      { tableName: 'refresh_tokens', schema: 'auth' },
      {
        token_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        account_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        token_hash: {
          type: Sequelize.STRING(255),
          allowNull: false,
          unique: true,
        },
        device_info: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        ip_address: {
          type: Sequelize.STRING(45),
          allowNull: true,
        },
        expires_at: {
          type: Sequelize.DATE,
          allowNull: false,
        },
        is_revoked: {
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

    // oauth_providers
    await queryInterface.createTable(
      { tableName: 'oauth_providers', schema: 'auth' },
      {
        oauth_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        account_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        provider: {
          type: Sequelize.ENUM('GOOGLE', 'FACEBOOK', 'GITHUB'),
          allowNull: false,
        },
        provider_user_id: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        access_token: {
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
    await queryInterface.dropTable({ tableName: 'oauth_providers', schema: 'auth' });
    await queryInterface.dropTable({ tableName: 'refresh_tokens', schema: 'auth' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS auth."enum_oauth_providers_provider";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS auth CASCADE;');
  },
};
