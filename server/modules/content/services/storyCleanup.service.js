const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const { removeStoryMedia, resolveStoryMedia } = require('../helpers/storyMedia');

const { Story } = models;
const retryDelayMs = 5 * 60 * 1000;

function readyToClean(now) {
  return {
    expires_at: { [Op.lte]: now },
    [Op.or]: [{ cleanup_retry_at: null }, { cleanup_retry_at: { [Op.lte]: now } }],
  };
}

async function removeIfUnshared(story, transaction) {
  const file = resolveStoryMedia(story.media_url);
  if (!file) return true;
  // Old records can refer to the same story-owned file. Serialize removals by reference.
  await sequelize.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', {
    bind: [`content:story-media:${story.media_url}`], transaction, logging: false,
  });
  const remaining = await Story.findOne({
    where: { media_url: story.media_url, story_id: { [Op.ne]: story.story_id } },
    attributes: ['story_id'], transaction, logging: false,
  });
  if (remaining) return true;
  try {
    await removeStoryMedia(file);
    return true;
  } catch {
    return false;
  }
}

async function purgeStoryById(storyId, now = new Date()) {
  return sequelize.transaction(async transaction => {
    const story = await Story.findOne({
      where: { story_id: storyId, ...readyToClean(now) },
      transaction, lock: transaction.LOCK.UPDATE, skipLocked: true, logging: false,
    });
    if (!story) return 'skipped';

    if (!(await removeIfUnshared(story, transaction))) {
      await story.update({ cleanup_retry_at: new Date(now.getTime() + retryDelayMs) }, { transaction, logging: false });
      return 'deferred';
    }

    // The foreign key on story_viewers cascades when this deletion commits.
    await story.destroy({ transaction, logging: false });
    return 'removed';
  });
}

async function cleanupExpiredStories({ now = new Date(), limit = 50 } = {}) {
  const batch = await Story.findAll({
    where: readyToClean(now),
    attributes: ['story_id'],
    order: [['expires_at', 'ASC'], ['story_id', 'ASC']],
    limit, raw: true, logging: false,
  });
  const result = { removed: 0, skipped: 0, deferred: 0 };
  for (const { story_id: storyId } of batch) {
    result[await purgeStoryById(storyId, now)]++;
  }
  return result;
}

module.exports = { cleanupExpiredStories, purgeStoryById };
