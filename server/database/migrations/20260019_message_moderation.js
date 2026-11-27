const table = { schema: 'conversation', tableName: 'messages' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(table, 'moderation_status', {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'SAFE',
      }, { transaction });
      await queryInterface.addColumn(table, 'moderation_label', {
        type: Sequelize.STRING(50),
        allowNull: true,
      }, { transaction });
      await queryInterface.addColumn(table, 'moderation_score', {
        type: Sequelize.FLOAT,
        allowNull: true,
      }, { transaction });
      await queryInterface.addColumn(table, 'moderation_warning', {
        type: Sequelize.STRING(255),
        allowNull: true,
      }, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const column of ['moderation_warning', 'moderation_score', 'moderation_label', 'moderation_status']) {
        await queryInterface.removeColumn(table, column, { transaction });
      }
    });
  },
};
