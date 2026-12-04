'use strict';

const { sequelize } = require('../utils/modelRegistry');
const { marker, trackingStatus } = require('../modules/ai_data/services/matchingTrackingHealth');
const { withDataset } = require('./matchingDatasets.cjs');

async function main() {
  if (process.env.NODE_ENV === 'test') require('../tests/fixtures/matchingTestDatabase.cjs');
  if (!['test', 'development'].includes(process.env.NODE_ENV) ||
      !['127.0.0.1', 'localhost', '::1'].includes(sequelize.config.host)) throw new Error('ML CLI requires a local database');
  const [, , action, id] = process.argv;
  if (action === 'tracking') return trackingStatus();
  if (action === 'pause' || action === 'resume') {
    await marker(action);
    return trackingStatus();
  }
  if (action === 'readiness' && /^[0-9a-f-]{36}$/i.test(id ?? '')) {
    return withDataset(id, data => JSON.parse(data).readiness);
  }
  throw new Error('Expected tracking, pause, resume or readiness <dataset-id>');
}

main().then(result => console.log(JSON.stringify(result, null, 2)))
  .catch(error => { console.error(error.name?.startsWith('Sequelize') ? 'ML database operation failed' : error.message); process.exitCode = 1; })
  .finally(() => sequelize.close());
