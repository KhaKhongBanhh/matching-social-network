'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS content;');

    // posts
    await queryInterface.createTable(
      { tableName: 'posts', schema: 'content' },
      {
        post_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        content: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        visibility: {
          type: Sequelize.ENUM('PUBLIC', 'FRIENDS', 'PRIVATE'),
          defaultValue: 'PUBLIC',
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

    // post_media
    await queryInterface.createTable(
      { tableName: 'post_media', schema: 'content' },
      {
        media_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        post_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'posts', schema: 'content' }, key: 'post_id' },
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
        order_index: {
          type: Sequelize.INTEGER,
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

    // post_reactions
    await queryInterface.createTable(
      { tableName: 'post_reactions', schema: 'content' },
      {
        reaction_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        post_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'posts', schema: 'content' }, key: 'post_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        type: {
          type: Sequelize.ENUM('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'),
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

    // comments
    await queryInterface.createTable(
      { tableName: 'comments', schema: 'content' },
      {
        comment_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        post_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'posts', schema: 'content' }, key: 'post_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        parent_comment_id: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
        content: {
          type: Sequelize.TEXT,
          allowNull: false,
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

    // comment_likes
    await queryInterface.createTable(
      { tableName: 'comment_likes', schema: 'content' },
      {
        like_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        comment_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'comments', schema: 'content' }, key: 'comment_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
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

    // hashtags
    await queryInterface.createTable(
      { tableName: 'hashtags', schema: 'content' },
      {
        hashtag_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        name: {
          type: Sequelize.STRING(100),
          allowNull: false,
          unique: true,
        },
        post_count: {
          type: Sequelize.INTEGER,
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

    // post_hashtags (junction)
    await queryInterface.createTable(
      { tableName: 'post_hashtags', schema: 'content' },
      {
        post_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          primaryKey: true,
          references: { model: { tableName: 'posts', schema: 'content' }, key: 'post_id' },
          onDelete: 'CASCADE',
        },
        hashtag_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          primaryKey: true,
          references: { model: { tableName: 'hashtags', schema: 'content' }, key: 'hashtag_id' },
          onDelete: 'CASCADE',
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

    // saved_posts
    await queryInterface.createTable(
      { tableName: 'saved_posts', schema: 'content' },
      {
        save_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        post_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'posts', schema: 'content' }, key: 'post_id' },
          onDelete: 'CASCADE',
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

    // stories
    await queryInterface.createTable(
      { tableName: 'stories', schema: 'content' },
      {
        story_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        user_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        media_url: {
          type: Sequelize.TEXT,
          allowNull: false,
        },
        media_type: {
          type: Sequelize.ENUM('IMAGE', 'VIDEO'),
          allowNull: false,
        },
        caption: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        expires_at: {
          type: Sequelize.DATE,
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

    // story_viewers
    await queryInterface.createTable(
      { tableName: 'story_viewers', schema: 'content' },
      {
        view_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        story_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'stories', schema: 'content' }, key: 'story_id' },
          onDelete: 'CASCADE',
        },
        viewer_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
        },
        viewed_at: {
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

    // post_shares
    await queryInterface.createTable(
      { tableName: 'post_shares', schema: 'content' },
      {
        share_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          defaultValue: Sequelize.literal("gen_random_uuid()::text"),
        },
        post_id: {
          type: Sequelize.STRING(50),
          allowNull: false,
          references: { model: { tableName: 'posts', schema: 'content' }, key: 'post_id' },
          onDelete: 'CASCADE',
        },
        user_id: {
          type: Sequelize.STRING(50),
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'post_shares', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'story_viewers', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'stories', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'saved_posts', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'post_hashtags', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'hashtags', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'comment_likes', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'comments', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'post_reactions', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'post_media', schema: 'content' });
    await queryInterface.dropTable({ tableName: 'posts', schema: 'content' });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS content."enum_posts_visibility";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS content."enum_post_media_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS content."enum_post_reactions_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS content."enum_stories_media_type";');
    await queryInterface.sequelize.query('DROP SCHEMA IF EXISTS content CASCADE;');
  },
};
