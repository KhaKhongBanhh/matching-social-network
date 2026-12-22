const stories = { schema: 'content', tableName: 'stories' };
const viewers = { schema: 'content', tableName: 'story_viewers' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.addColumn(stories, 'cleanup_retry_at', { type: Sequelize.DATE }, { transaction });
      await queryInterface.addIndex(stories, ['expires_at', 'story_id'], { name: 'idx_story_expiry', transaction });
      await queryInterface.addIndex(stories, ['media_url'], { name: 'idx_story_media_url', transaction });
      await queryInterface.sequelize.query('LOCK TABLE content.story_viewers IN ACCESS EXCLUSIVE MODE', { transaction });
      await queryInterface.sequelize.query(`
        DELETE FROM content.story_viewers
        WHERE view_id IN (
          SELECT view_id FROM (
            SELECT view_id, row_number() OVER (
              PARTITION BY story_id, viewer_id ORDER BY viewed_at ASC NULLS LAST, view_id
            ) AS position FROM content.story_viewers
          ) AS ranked WHERE position > 1
        )
      `, { transaction });
      await queryInterface.addIndex(viewers, ['story_id', 'viewer_id'],
        { name: 'uq_story_viewer', unique: true, transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.removeIndex(viewers, 'uq_story_viewer', { transaction });
      await queryInterface.removeIndex(stories, 'idx_story_media_url', { transaction });
      await queryInterface.removeIndex(stories, 'idx_story_expiry', { transaction });
      await queryInterface.removeColumn(stories, 'cleanup_retry_at', { transaction });
    });
  },
};
