const table = { schema: 'conversation', tableName: 'messages' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.addColumn(table, 'edit_version', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 }, { transaction });
      await queryInterface.addColumn(table, 'edited_at', { type: Sequelize.DATE, allowNull: true }, { transaction });
      await queryInterface.addColumn(table, 'text_send_hash', { type: Sequelize.STRING(64), allowNull: true }, { transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      for (const column of ['text_send_hash', 'edited_at', 'edit_version']) await queryInterface.removeColumn(table, column, { transaction });
    });
  },
};
