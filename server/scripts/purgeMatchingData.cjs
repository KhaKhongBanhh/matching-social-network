'use strict';

const { sequelize } = require('../utils/modelRegistry');
const { purgeExpiredMatchingData } = require('../modules/ai_data/services/matchingDeletion.service');

async function main() {
  try {
    const expired = await purgeExpiredMatchingData();
    console.log(JSON.stringify(expired));
  } finally {
    await sequelize.close();
  }
}

main().catch(error => {
  console.error('Matching retention failed:', error.name);
  process.exitCode = 1;
});
