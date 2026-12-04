'use strict';

const table = { schema: 'ai_data', tableName: 'matching_consents' };

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async transaction => {
      await queryInterface.createTable(table, {
        user_id: {
          type: Sequelize.STRING(50),
          primaryKey: true,
          allowNull: false,
          references: { model: { schema: 'account', tableName: 'users' }, key: 'user_id' },
          onDelete: 'CASCADE',
        },
        scope: { type: Sequelize.STRING(40), primaryKey: true, allowNull: false },
        granted: { type: Sequelize.BOOLEAN, allowNull: false },
        epoch: { type: Sequelize.INTEGER, allowNull: false },
        granted_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false },
        updated_at: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.sequelize.query(`
        ALTER TABLE ai_data.matching_consents
        ADD CONSTRAINT matching_consents_scope_ck
          CHECK (scope IN ('dating_personalization', 'social_personalization', 'evaluation_training')),
        ADD CONSTRAINT matching_consents_epoch_ck CHECK (epoch > 0),
        ADD CONSTRAINT matching_consents_granted_at_ck CHECK (granted = (granted_at IS NOT NULL))
      `, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable(table);
  },
};
