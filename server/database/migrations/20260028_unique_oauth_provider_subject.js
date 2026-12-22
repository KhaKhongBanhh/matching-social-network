'use strict';

const table = { schema: 'auth', tableName: 'oauth_providers' };
const name = 'uq_oauth_provider_subject';

module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex(table, ['provider', 'provider_user_id'], { name, unique: true });
  },
  async down(queryInterface) {
    await queryInterface.removeIndex(table, name);
  },
};
