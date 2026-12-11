'use strict';

const originalScopes = "'dating_personalization', 'social_personalization', 'evaluation_training'";
const scope = 'dating_bio_gemini';

async function updateConstraint(queryInterface, allowedScopes, revokePilot = false) {
  await queryInterface.sequelize.transaction(async transaction => {
    if (revokePilot) {
      await queryInterface.sequelize.query('DELETE FROM ai_data.matching_consents WHERE scope = :scope',
        { transaction, replacements: { scope } });
    }
    await queryInterface.sequelize.query(`
      ALTER TABLE ai_data.matching_consents
      DROP CONSTRAINT matching_consents_scope_ck,
      ADD CONSTRAINT matching_consents_scope_ck CHECK (scope IN (${allowedScopes}))
    `, { transaction });
  });
}

module.exports = {
  up: queryInterface => updateConstraint(queryInterface, `${originalScopes}, '${scope}'`),
  down: queryInterface => updateConstraint(queryInterface, originalScopes, true),
};
