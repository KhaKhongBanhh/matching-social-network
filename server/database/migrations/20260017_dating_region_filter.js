const profiles = { schema: 'dating', tableName: 'dating_profiles' };
const preferences = { schema: 'dating', tableName: 'dating_preferences' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.addColumn(profiles, 'region_code', { type: Sequelize.STRING(2), allowNull: true }, { transaction });
      await queryInterface.addColumn(preferences, 'distance_filter_enabled', {
        type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false,
      }, { transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.removeColumn(preferences, 'distance_filter_enabled', { transaction });
      await queryInterface.removeColumn(profiles, 'region_code', { transaction });
    });
  },
};
