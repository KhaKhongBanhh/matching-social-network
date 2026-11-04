'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.addColumn({ schema: 'conversation', tableName: 'messages' }, 'client_message_id', {
        type: Sequelize.STRING(36), allowNull: true,
      }, { transaction });
      await queryInterface.addIndex({ schema: 'conversation', tableName: 'messages' },
        ['conversation_id', 'sender_id', 'client_message_id'], {
          unique: true, name: 'uq_message_client_send', transaction,
        });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.removeIndex({ schema: 'conversation', tableName: 'messages' }, 'uq_message_client_send', { transaction });
      await queryInterface.removeColumn({ schema: 'conversation', tableName: 'messages' }, 'client_message_id', { transaction });
    });
  },
};
