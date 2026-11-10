module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn({ schema: 'account', tableName: 'user_verifications' }, 'attempts', {
      type: Sequelize.INTEGER, allowNull: false, defaultValue: 0,
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn({ schema: 'account', tableName: 'user_verifications' }, 'attempts');
  },
};
