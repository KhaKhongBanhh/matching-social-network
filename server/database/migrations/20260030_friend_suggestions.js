'use strict';

const table = { schema: 'friend', tableName: 'suggestion_dismissals' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      const userId = () => ({
        type: Sequelize.STRING(50), allowNull: false, primaryKey: true,
        references: { model: { schema: 'account', tableName: 'users' }, key: 'user_id' },
        onDelete: 'CASCADE',
      });
      await queryInterface.createTable(table, {
        viewer_id: userId(), target_id: userId(),
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      }, { transaction });
      await queryInterface.sequelize.query(`ALTER TABLE friend.suggestion_dismissals
        ADD CONSTRAINT suggestion_dismissals_not_self CHECK (viewer_id <> target_id)`, { transaction });
      await queryInterface.addIndex(table, ['target_id'], { transaction });
    });
  },
  async down(queryInterface) { await queryInterface.dropTable(table); },
};
