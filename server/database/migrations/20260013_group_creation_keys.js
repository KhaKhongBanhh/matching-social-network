module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      const table = { schema: 'conversation', tableName: 'conversations' };
      await queryInterface.addColumn(table, 'client_creation_id', { type: Sequelize.STRING(36), allowNull: true }, { transaction });
      await queryInterface.addColumn(table, 'creation_fingerprint', { type: Sequelize.STRING(64), allowNull: true }, { transaction });
      await queryInterface.addIndex(table, ['created_by', 'client_creation_id'], { unique: true, name: 'uq_conversation_creation_key', transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      const table = { schema: 'conversation', tableName: 'conversations' };
      await queryInterface.removeIndex(table, 'uq_conversation_creation_key', { transaction });
      await queryInterface.removeColumn(table, 'creation_fingerprint', { transaction });
      await queryInterface.removeColumn(table, 'client_creation_id', { transaction });
    });
  },
};
