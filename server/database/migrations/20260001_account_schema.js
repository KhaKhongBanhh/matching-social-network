'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Tạo schema
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS account;');

    // 2. Tạo bảng accounts
    await queryInterface.createTable(
      { tableName: 'accounts', schema: 'account' },
      {
        account_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        username: {
          type: Sequelize.STRING(50),
          unique: true,
          allowNull: false,
        },
        email: {
          type: Sequelize.STRING(255),
          unique: true,
          allowNull: false,
        },
        password_hash: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        role: {
          type: Sequelize.ENUM('USER', 'ADMIN'),
          defaultValue: 'USER',
          allowNull: false,
        },
        is_email_verified: {
          type: Sequelize.BOOLEAN,
          defaultValue: false,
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

    // 3. Tạo bảng users
    await queryInterface.createTable(
      { tableName: 'users', schema: 'account' },
      {
        user_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        account_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          references: { model: { tableName: 'accounts', schema: 'account' }, key: 'account_id' },
          onDelete: 'CASCADE',
        },
        full_name: {
          type: Sequelize.STRING(100),
          allowNull: false,
        },
        date_of_birth: {
          type: Sequelize.DATEONLY,
          allowNull: true,
        },
        gender: {
          type: Sequelize.ENUM('MALE', 'FEMALE', 'OTHER'),
          allowNull: true,
        },
        avatar_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        cover_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        bio: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        location: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        website: {
          type: Sequelize.STRING(255),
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

    // 4. Tạo bảng user_profiles
    await queryInterface.createTable(
      { tableName: 'user_profiles', schema: 'account' },
      {
        profile_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          references: { model: { tableName: 'users', schema: 'account' }, key: 'user_id' },
          onDelete: 'CASCADE',
        },
        phone_number: {
          type: Sequelize.STRING(20),
          allowNull: true,
        },
        relationship_status: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        education: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        work: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        interests: {
          type: Sequelize.ARRAY(Sequelize.STRING),
          allowNull: true,
        },
        privacy_level: {
          type: Sequelize.ENUM('PUBLIC', 'FRIENDS', 'PRIVATE'),
          defaultValue: 'PUBLIC',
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

    // 5. Tạo bảng user_verifications
    await queryInterface.createTable(
      { tableName: 'user_verifications', schema: 'account' },
      {
        verification_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        account_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'accounts', schema: 'account' }, key: 'account_id' },
          onDelete: 'CASCADE',
        },
        type: {
          type: Sequelize.ENUM('EMAIL', 'PHONE', 'PASSWORD_RESET'),
          allowNull: false,
        },
        token: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        expires_at: {
          type: Sequelize.DATE,
          allowNull: false,
        },
        is_used: {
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

    // 6. Tạo bảng admin_profiles
    await queryInterface.createTable(
      { tableName: 'admin_profiles', schema: 'account' },
      {
        admin_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        account_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          references: { model: { tableName: 'accounts', schema: 'account' }, key: 'account_id' },
          onDelete: 'CASCADE',
        },
        department: {
          type: Sequelize.STRING(100),
          allowNull: true,
        },
        permissions: {
          type: Sequelize.ARRAY(Sequelize.STRING),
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
    await queryInterface.dropTable({ tableName: 'admin_profiles', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'user_verifications', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'user_profiles', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'users', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'accounts', schema: 'account' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS account."enum_accounts_role";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS account."enum_users_gender";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS account."enum_user_profiles_privacy_level";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS account."enum_user_verifications_type";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS account CASCADE;');
  },
};
