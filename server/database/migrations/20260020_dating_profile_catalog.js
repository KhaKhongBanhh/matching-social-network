const profiles = { schema: 'dating', tableName: 'dating_profiles' };
const tagLimit = 'ck_dating_profiles_interest_tags_limit_v1';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.addColumn(profiles, 'dating_goal', {
        type: Sequelize.STRING(50), allowNull: true,
      }, { transaction });
      await queryInterface.addColumn(profiles, 'interest_tags', {
        type: Sequelize.ARRAY(Sequelize.STRING(50)), allowNull: false, defaultValue: [],
      }, { transaction });
      await queryInterface.addColumn(profiles, 'interest_taxonomy_version', {
        type: Sequelize.INTEGER, allowNull: false, defaultValue: 1,
      }, { transaction });
      await queryInterface.addConstraint(profiles, {
        fields: ['interest_tags'],
        type: 'check',
        name: tagLimit,
        where: Sequelize.where(Sequelize.fn('cardinality', Sequelize.col('interest_tags')), Sequelize.Op.lte, 5),
        transaction,
      });
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.removeConstraint(profiles, tagLimit, { transaction });
      await queryInterface.removeColumn(profiles, 'interest_taxonomy_version', { transaction });
      await queryInterface.removeColumn(profiles, 'interest_tags', { transaction });
      await queryInterface.removeColumn(profiles, 'dating_goal', { transaction });
    });
  },
};
