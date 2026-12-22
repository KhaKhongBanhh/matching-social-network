const { setTimeout: sleep } = require('node:timers/promises');
const { sequelize } = require('../utils/modelRegistry');
const { cleanupExpiredStories } = require('../modules/content/services/storyCleanup.service');

function boundedInteger(name, fallback, min, max) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return value;
}

async function main() {
  const once = process.argv[2] === '--once';
  if (process.argv.length > (once ? 3 : 2)) throw new Error('Invalid story cleanup arguments');
  const interval = boundedInteger('STORY_CLEANUP_INTERVAL_MS', 60_000, 1000, 3_600_000);
  const limit = boundedInteger('STORY_CLEANUP_BATCH_SIZE', 50, 1, 200);
  const stop = new AbortController();
  process.once('SIGINT', () => stop.abort());
  process.once('SIGTERM', () => stop.abort());

  do {
    try {
      const result = await cleanupExpiredStories({ limit });
      if (once || result.removed || result.deferred) console.log(JSON.stringify(result));
      if (once && result.deferred) process.exitCode = 1;
    } catch {
      console.error('Story cleanup cycle failed. Pending stories will be retried.');
      if (once) process.exitCode = 1;
    }
    if (!once && !stop.signal.aborted) {
      await sleep(interval, undefined, { signal: stop.signal }).catch(error => {
        if (error.name !== 'AbortError') throw error;
      });
    }
  } while (!once && !stop.signal.aborted);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => sequelize.close());
