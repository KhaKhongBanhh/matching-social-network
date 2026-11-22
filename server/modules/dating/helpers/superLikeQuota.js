const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');

const DAY_MS = 24 * 60 * 60 * 1000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAILY_LIMIT = 1;

async function getSuperLikeQuota(userId, now = new Date(), transaction) {
  const timestamp = now.getTime();
  const start = Math.floor((timestamp + VIETNAM_OFFSET_MS) / DAY_MS) * DAY_MS - VIETNAM_OFFSET_MS;
  const end = start + DAY_MS;
  const used = await models.SwipeInteraction.count({
    where: {
      swiper_id: userId,
      direction: 'SUPER',
      createdAt: { [Op.gte]: new Date(start), [Op.lt]: new Date(end) },
    },
    transaction,
  });
  return {
    limit: DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - used),
    resets_at: new Date(end).toISOString(),
    reset_in_ms: end - timestamp,
  };
}

module.exports = { getSuperLikeQuota };
