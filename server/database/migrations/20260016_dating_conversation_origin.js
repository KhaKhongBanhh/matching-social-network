const table = { schema: 'conversation', tableName: 'conversations' };
const index = 'uq_conversations_dating_match_origin';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      // Existing DIRECT rows do not record what originally created them.
      await queryInterface.addColumn(table, 'dating_match_id', { type: Sequelize.STRING(50), allowNull: true }, { transaction });
      await queryInterface.addIndex(table, ['dating_match_id'], { name: index, unique: true, transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.removeIndex(table, index, { transaction });
      await queryInterface.removeColumn(table, 'dating_match_id', { transaction });
    });
  },
};
