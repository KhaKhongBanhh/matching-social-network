'use strict';

const { setTimeout: sleep } = require('node:timers/promises');
const { sequelize } = require('../utils/modelRegistry');
const { runWorkerOnce, workerConfig, getWorkerHealth } = require('../modules/ai_data/services/matchingEventWorker.service');
const { purgeExpiredMatchingData } = require('../modules/ai_data/services/matchingDeletion.service');
const { runSocialWorkerOnce } = require('../modules/ai_data/services/matchingSocialEvidence.service');
const { recordWorkerSample } = require('../modules/ai_data/services/matchingTrackingHealth');

async function main() {
  if (process.argv.length === 3 && process.argv[2] === '--health') {
    try {
      const health = await getWorkerHealth();
      console.log(JSON.stringify(health));
      if (health.alerts.length) process.exitCode = 1;
    } catch {
      console.log(JSON.stringify({ worker: null, alerts: ['health_check_failed'] }));
      process.exitCode = 1;
    }
    return;
  }
  const once = process.argv[2] === '--once';
  if (process.argv.length > (once ? 3 : 2)) throw new Error('Invalid worker arguments');
  const config = workerConfig();
  let stopping = false;
  let cleanupAt = 0;
  let sampleAt = 0;
  const stop = () => { stopping = true; };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  do {
    if (Date.now() >= cleanupAt) {
      try {
        await purgeExpiredMatchingData(new Date(), { ifDueMs: config.cleanupMs });
        cleanupAt = Date.now() + config.cleanupMs;
      } catch {
        console.error('Matching retention cycle failed');
        cleanupAt = Date.now() + config.pollMs;
        if (once) process.exitCode = 1;
      }
    }
    const [pair, social] = await Promise.allSettled([runWorkerOnce(config), runSocialWorkerOnce(config)]);
    const failed = [pair, social].some(cycle => cycle.status === 'rejected' || cycle.value.errors > 0);
    if (process.env.MATCHING_TRACKING_HISTORY === '1' && (failed || Date.now() >= sampleAt)) {
      sampleAt = Date.now() + 60_000;
      try { await recordWorkerSample(await getWorkerHealth(), failed); }
      catch { console.error('Matching tracking health sample unavailable'); }
    }
    if (once || failed) {
      // Never include thrown database details, identifiers or payloads.
      const result = cycle => cycle.status === 'fulfilled' ? cycle.value : { unavailable: true };
      console.log(JSON.stringify({ pair: result(pair), social: result(social) }));
    }
    if (once && failed) process.exitCode = 1;
    const full = [pair, social].some(cycle => cycle.status === 'fulfilled' && cycle.value.claimed === config.limit);
    if (!once && !stopping && (!full || failed)) await sleep(config.pollMs);
  } while (!once && !stopping);
}

main().catch(() => { console.error('Matching worker startup failed'); process.exitCode = 1; })
  .finally(() => sequelize.close());
