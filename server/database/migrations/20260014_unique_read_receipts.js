module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.sequelize.query(`LOCK TABLE conversation.message_read_receipts IN ACCESS EXCLUSIVE MODE`, { transaction });
      await queryInterface.sequelize.query(`DELETE FROM conversation.message_read_receipts WHERE receipt_id IN (
        SELECT receipt_id FROM (SELECT receipt_id, row_number() OVER (
          PARTITION BY message_id, user_id ORDER BY read_at ASC NULLS LAST, receipt_id ASC
        ) AS position FROM conversation.message_read_receipts) AS ranked WHERE position > 1
      )`, { transaction });
      await queryInterface.addIndex({ schema: 'conversation', tableName: 'message_read_receipts' },
        ['message_id', 'user_id'], { unique: true, name: 'uq_message_reader', transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.removeIndex({ schema: 'conversation', tableName: 'message_read_receipts' }, 'uq_message_reader');
  },
};
