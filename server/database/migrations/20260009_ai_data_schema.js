'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS ai_data;');

    // ai_datasets
    await queryInterface.createTable(
      { tableName: 'ai_datasets', schema: 'ai_data' },
      {
        dataset_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        name: { type: Sequelize.STRING(255), allowNull: false },
        description: { type: Sequelize.TEXT, allowNull: true },
        type: { type: Sequelize.STRING(100), allowNull: true },
        record_count: { type: Sequelize.BIGINT, defaultValue: 0 },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // ai_model_versions
    await queryInterface.createTable(
      { tableName: 'ai_model_versions', schema: 'ai_data' },
      {
        model_version_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        model_name: { type: Sequelize.STRING(100), allowNull: false },
        version: { type: Sequelize.STRING(50), allowNull: false },
        description: { type: Sequelize.TEXT, allowNull: true },
        status: {
          type: Sequelize.ENUM('TRAINING', 'READY', 'DEPRECATED'),
          defaultValue: 'TRAINING',
        },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // ai_training_runs
    await queryInterface.createTable(
      { tableName: 'ai_training_runs', schema: 'ai_data' },
      {
        run_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        model_version_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'ai_model_versions', schema: 'ai_data' }, key: 'model_version_id' },
          onDelete: 'CASCADE',
        },
        dataset_id: {
          type: Sequelize.STRING(50),
          allowNull: true,
          references: { model: { tableName: 'ai_datasets', schema: 'ai_data' }, key: 'dataset_id' },
          onDelete: 'SET NULL',
        },
        status: {
          type: Sequelize.ENUM('PENDING', 'RUNNING', 'COMPLETED', 'FAILED'),
          defaultValue: 'PENDING',
        },
        started_at: { type: Sequelize.DATE, allowNull: true },
        ended_at: { type: Sequelize.DATE, allowNull: true },
        metrics: { type: Sequelize.JSONB, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // ai_censorship_logs
    await queryInterface.createTable(
      { tableName: 'ai_censorship_logs', schema: 'ai_data' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        content_type: { type: Sequelize.STRING(50), allowNull: false },
        content_id: { type: Sequelize.STRING(50), allowNull: false },
        user_id: { type: Sequelize.STRING(50), allowNull: true },
        result: {
          type: Sequelize.ENUM('SAFE', 'FLAGGED', 'BLOCKED'),
          allowNull: false,
        },
        confidence: { type: Sequelize.FLOAT, allowNull: true },
        reason: { type: Sequelize.TEXT, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // sentiment_analysis_logs
    await queryInterface.createTable(
      { tableName: 'sentiment_analysis_logs', schema: 'ai_data' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        content_type: { type: Sequelize.STRING(50), allowNull: false },
        content_id: { type: Sequelize.STRING(50), allowNull: false },
        sentiment: {
          type: Sequelize.ENUM('POSITIVE', 'NEUTRAL', 'NEGATIVE'),
          allowNull: false,
        },
        score: { type: Sequelize.FLOAT, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // recommendation_caches
    await queryInterface.createTable(
      { tableName: 'recommendation_caches', schema: 'ai_data' },
      {
        cache_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: false },
        type: { type: Sequelize.STRING(50), allowNull: false },
        recommendations: { type: Sequelize.JSONB, allowNull: true },
        expires_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // recommendation_logs
    await queryInterface.createTable(
      { tableName: 'recommendation_logs', schema: 'ai_data' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: false },
        recommended_id: { type: Sequelize.STRING(50), allowNull: false },
        type: { type: Sequelize.STRING(50), allowNull: false },
        score: { type: Sequelize.FLOAT, allowNull: true },
        is_clicked: { type: Sequelize.BOOLEAN, defaultValue: false },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // user_behavior_logs
    await queryInterface.createTable(
      { tableName: 'user_behavior_logs', schema: 'ai_data' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: false },
        action: { type: Sequelize.STRING(100), allowNull: false },
        entity_type: { type: Sequelize.STRING(50), allowNull: true },
        entity_id: { type: Sequelize.STRING(50), allowNull: true },
        metadata: { type: Sequelize.JSONB, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // search_logs
    await queryInterface.createTable(
      { tableName: 'search_logs', schema: 'ai_data' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: true },
        query: { type: Sequelize.TEXT, allowNull: false },
        result_count: { type: Sequelize.INTEGER, defaultValue: 0 },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // trust_scores
    await queryInterface.createTable(
      { tableName: 'trust_scores', schema: 'ai_data' },
      {
        score_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: false, unique: true },
        score: { type: Sequelize.FLOAT, defaultValue: 100.0 },
        level: {
          type: Sequelize.ENUM('HIGH', 'MEDIUM', 'LOW', 'BANNED'),
          defaultValue: 'HIGH',
        },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // trust_score_logs
    await queryInterface.createTable(
      { tableName: 'trust_score_logs', schema: 'ai_data' },
      {
        log_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: false },
        delta: { type: Sequelize.FLOAT, allowNull: false },
        reason: { type: Sequelize.TEXT, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // report_categories
    await queryInterface.createTable(
      { tableName: 'report_categories', schema: 'ai_data' },
      {
        category_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        name: { type: Sequelize.STRING(100), allowNull: false, unique: true },
        description: { type: Sequelize.TEXT, allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // user_reports
    await queryInterface.createTable(
      { tableName: 'user_reports', schema: 'ai_data' },
      {
        report_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        reporter_id: { type: Sequelize.STRING(50), allowNull: false },
        reported_id: { type: Sequelize.STRING(50), allowNull: true },
        content_type: { type: Sequelize.STRING(50), allowNull: true },
        content_id: { type: Sequelize.STRING(50), allowNull: true },
        category_id: {
          type: Sequelize.STRING(50),
          allowNull: true,
          references: { model: { tableName: 'report_categories', schema: 'ai_data' }, key: 'category_id' },
          onDelete: 'SET NULL',
        },
        description: { type: Sequelize.TEXT, allowNull: true },
        status: {
          type: Sequelize.ENUM('PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'),
          defaultValue: 'PENDING',
        },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // appeal_requests
    await queryInterface.createTable(
      { tableName: 'appeal_requests', schema: 'ai_data' },
      {
        appeal_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: { type: Sequelize.STRING(50), allowNull: false },
        report_id: {
          type: Sequelize.STRING(50),
          allowNull: true,
          references: { model: { tableName: 'user_reports', schema: 'ai_data' }, key: 'report_id' },
          onDelete: 'SET NULL',
        },
        reason: { type: Sequelize.TEXT, allowNull: false },
        status: {
          type: Sequelize.ENUM('PENDING', 'APPROVED', 'REJECTED'),
          defaultValue: 'PENDING',
        },
        reviewed_by: { type: Sequelize.STRING(50), allowNull: true },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'appeal_requests', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'user_reports', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'report_categories', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'trust_score_logs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'trust_scores', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'search_logs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'user_behavior_logs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'recommendation_logs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'recommendation_caches', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'sentiment_analysis_logs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'ai_censorship_logs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'ai_training_runs', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'ai_model_versions', schema: 'ai_data' });
    await queryInterface.dropTable({ tableName: 'ai_datasets', schema: 'ai_data' });
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS ai_data CASCADE;');
  },
};
