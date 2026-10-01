'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS advertisement;');

    // advertisements
    await queryInterface.createTable(
      { tableName: 'advertisements', schema: 'advertisement' },
      {
        ad_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        advertiser_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        title: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        description: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        media_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        landing_url: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        status: {
          type: Sequelize.ENUM('DRAFT', 'ACTIVE', 'PAUSED', 'ENDED', 'REJECTED'),
          defaultValue: 'DRAFT',
        },
        budget: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: true,
        },
        start_date: {
          type: Sequelize.DATEONLY,
          allowNull: true,
        },
        end_date: {
          type: Sequelize.DATEONLY,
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

    // advertisement_targeting
    await queryInterface.createTable(
      { tableName: 'advertisement_targeting', schema: 'advertisement' },
      {
        targeting_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        ad_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          references: { model: { tableName: 'advertisements', schema: 'advertisement' }, key: 'ad_id' },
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
        genders: {
          type: Sequelize.ARRAY(Sequelize.STRING),
          allowNull: true,
        },
        locations: {
          type: Sequelize.ARRAY(Sequelize.STRING),
          allowNull: true,
        },
        interests: {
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

    // advertisement_stats
    await queryInterface.createTable(
      { tableName: 'advertisement_stats', schema: 'advertisement' },
      {
        stat_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        ad_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          unique: true,
          references: { model: { tableName: 'advertisements', schema: 'advertisement' }, key: 'ad_id' },
          onDelete: 'CASCADE',
        },
        impressions: {
          type: Sequelize.BIGINT,
          defaultValue: 0,
        },
        clicks: {
          type: Sequelize.BIGINT,
          defaultValue: 0,
        },
        spend: {
          type: Sequelize.DECIMAL(12, 2),
          defaultValue: 0,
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

    // advertisement_impressions
    await queryInterface.createTable(
      { tableName: 'advertisement_impressions', schema: 'advertisement' },
      {
        impression_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        ad_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'advertisements', schema: 'advertisement' }, key: 'ad_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        is_clicked: {
          type: Sequelize.BOOLEAN,
          defaultValue: false,
        },
        shown_at: {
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
    await queryInterface.dropTable({ tableName: 'advertisement_impressions', schema: 'advertisement' });
    await queryInterface.dropTable({ tableName: 'advertisement_stats', schema: 'advertisement' });
    await queryInterface.dropTable({ tableName: 'advertisement_targeting', schema: 'advertisement' });
    await queryInterface.dropTable({ tableName: 'advertisements', schema: 'advertisement' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS advertisement."enum_advertisements_status";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS advertisement CASCADE;');
  },
};
