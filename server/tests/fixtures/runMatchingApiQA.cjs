'use strict';

// Starts only disposable loopback API processes. Fixture DB credentials must
// be supplied by the caller, exactly as for existing Matching Golden tests.
require('./matchingTestDatabase.cjs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn, fork } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { once } = require('node:events');
const root = path.resolve(__dirname, '../../..');
const port = Number(process.env.DATING_TEST_API_PORT);
assert.ok(Number.isInteger(port) && port >= 10000 && port <= 65535, 'Explicit QA loopback API port required');

async function runSuite(policy, modes) {
  const env = { ...process.env, PORT: String(port), MATCHING_DISCOVERY_POLICY: policy };
  const api = fork(__filename, ['api'], { cwd: path.join(root, 'server'), env, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
  const exit = once(api, 'exit');
  try {
    await Promise.race([
      once(api, 'message').then(([message]) => assert.equal(message, 'listening')),
      exit.then(([code]) => { throw new Error('QA API stopped: ' + code); }),
      delay(20000, null, { ref: false }).then(() => { throw new Error('QA API startup timed out'); }),
    ]);
    for (const mode of modes) {
      console.log('Matching API suite', policy, mode || 'regression');
      const suite = spawn(process.execPath, ['scripts/datingIntegration.cjs'], {
        cwd: path.join(root, 'client'), env: { ...env, MATCHING_GOLDEN_MODE: mode }, stdio: 'inherit',
      });
      const [code] = await once(suite, 'exit');
      assert.equal(code, 0, 'Matching suite failed: ' + (mode || policy));
    }
  } finally {
    api.kill();
    await exit;
  }
}

if (process.argv[2] === 'api') {
  process.on('disconnect', () => process.exit(0));
  const { server } = require('../../index');
  // index starts listening after async DB authentication.
  const listen = server.listen.bind(server);
  server.listen = (port, callback) => listen(port, '127.0.0.1', callback);
  server.once('listening', () => process.send('listening'));
} else {
  (async () => {
    const requested = process.argv[2] ?? 'all';
    if (!['all', 'events', 'outcomes', 'interests', 'regression'].includes(requested)) {
      throw new Error('Expected all, events, outcomes, interests or regression');
    }
    if (requested === 'all' || requested === 'events') await runSuite('hybrid', ['events']);
    if (requested === 'all' || requested === 'outcomes') await runSuite('hybrid', ['outcomes']);
    if (requested === 'all' || requested === 'interests') await runSuite('behavioral', ['interests']);
    if (requested === 'all' || requested === 'regression') {
      await runSuite('legacy', ['legacy']);
      await runSuite('hybrid', ['', 'hybrid']);
    }
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
