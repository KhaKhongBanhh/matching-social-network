'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS dating;');

    // dating_profiles
    await queryInterface.createTable(
      { tableName: 'dating_profiles', schema: 'dating' },
      {
        dating_profile_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
        },
        bio: {
          type: Sequelize.TEXT,
          allowNull: true,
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

    // dating_media
    await queryInterface.createTable(
      { tableName: 'dating_media', schema: 'dating' },
      {
        media_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        dating_profile_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'dating_profiles', schema: 'dating' }, key: 'dating_profile_id' },
          onDelete: 'CASCADE',
        },
        url: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        type: {
          type: Sequelize.ENUM('IMAGE', 'VIDEO'),
          allowNull: false,
        },
        is_primary: {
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

    // dating_preferences
    await queryInterface.createTable(
      { tableName: 'dating_preferences', schema: 'dating' },
      {
        pref_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        dating_profile_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          references: { model: { tableName: 'dating_profiles', schema: 'dating' }, key: 'dating_profile_id' },
          onDelete: 'CASCADE',
        },
        min_age: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        max_age: {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        preferred_gender: {
          type: Sequelize.ENUM('MALE', 'FEMALE', 'OTHER', 'ANY'),
          defaultValue: 'ANY',
        },
        max_distance_km: {
          type: Sequelize.INTEGER,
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

    // swipe_interactions
    await queryInterface.createTable(
      { tableName: 'swipe_interactions', schema: 'dating' },
      {
        swipe_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        swiper_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        swiped_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        direction: {
          type: Sequelize.ENUM('LEFT', 'RIGHT', 'SUPER'),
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

    // dating_matches
    await queryInterface.createTable(
      { tableName: 'dating_matches', schema: 'dating' },
      {
        match_id: {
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
        is_active: {
          type: Sequelize.BOOLEAN,
          defaultValue: true,
        },
        matched_at: {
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'dating_matches', schema: 'dating' });
    await queryInterface.dropTable({ tableName: 'swipe_interactions', schema: 'dating' });
    await queryInterface.dropTable({ tableName: 'dating_preferences', schema: 'dating' });
    await queryInterface.dropTable({ tableName: 'dating_media', schema: 'dating' });
    await queryInterface.dropTable({ tableName: 'dating_profiles', schema: 'dating' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS dating."enum_dating_media_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS dating."enum_dating_preferences_preferred_gender";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS dating."enum_swipe_interactions_direction";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS dating CASCADE;');
  },
};
