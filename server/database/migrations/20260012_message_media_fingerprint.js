module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn({ schema: 'conversation', tableName: 'messages' }, 'media_fingerprint', { type: Sequelize.STRING(64), allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn({ schema: 'conversation', tableName: 'messages' }, 'media_fingerprint');
  },
};
