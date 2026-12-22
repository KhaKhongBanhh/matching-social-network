'use strict';

const table = { schema: 'account', tableName: 'pending_registrations' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.createTable(table, {
        email: { type: Sequelize.STRING(255), primaryKey: true, allowNull: false },
        code_hash: { type: Sequelize.STRING(64), allowNull: false },
        attempts: { type: Sequelize.SMALLINT, allowNull: false, defaultValue: 0 },
        ticket_hash: { type: Sequelize.STRING(64), unique: true },
        expires_at: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.addIndex(table, ['expires_at'], { transaction });
    });
  },
  async down(queryInterface) { await queryInterface.dropTable(table); },
};
