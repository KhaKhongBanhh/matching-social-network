'use strict';

/**
 * Chống race condition cho dating:
 * - swipe_interactions: mỗi (swiper_id, swiped_id) chỉ có 1 bản ghi
 * - dating_matches: mỗi cặp user chỉ có 1 match, không phụ thuộc thứ tự (A,B) hay (B,A)
 *
 * Trước khi tạo index, xóa bản ghi trùng (giữ bản ghi cũ nhất) để migration không bị lỗi
 * trên DB đã có dữ liệu.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const { sequelize } = queryInterface;

    // 1. Dọn swipe trùng
    await sequelize.query(`
      DELETE FROM dating.swipe_interactions a
      USING dating.swipe_interactions b
      WHERE a.swiper_id = b.swiper_id
        AND a.swiped_id = b.swiped_id
        AND (a.created_at, a.swipe_id) > (b.created_at, b.swipe_id);
    `);

    // 2. Dọn match trùng (kể cả đảo thứ tự cặp)
    await sequelize.query(`
      DELETE FROM dating.dating_matches a
      USING dating.dating_matches b
      WHERE LEAST(a.user_id_1, a.user_id_2) = LEAST(b.user_id_1, b.user_id_2)
        AND GREATEST(a.user_id_1, a.user_id_2) = GREATEST(b.user_id_1, b.user_id_2)
        AND (a.created_at, a.match_id) > (b.created_at, b.match_id);
    `);

    // 3. Unique index
    await sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_swipe_interactions_swiper_swiped
      ON dating.swipe_interactions (swiper_id, swiped_id);
    `);
    await sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_dating_matches_pair
      ON dating.dating_matches (LEAST(user_id_1, user_id_2), GREATEST(user_id_1, user_id_2));
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS dating.uq_dating_matches_pair;');
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS dating.uq_swipe_interactions_swiper_swiped;');
  },
};

