'use strict';

const path = require('node:path');
const { spawn } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const root = path.resolve(__dirname, '../../..', '..');

const schema = 'directed-discover-v1';
const fixtureUser = /^m9-shadow-fixture-[a-z0-9-]{1,32}$/;
const demoCandidate = /^m9-shadow-fixture-demo-[a-z0-9-]{1,27}$/;

function fixtureEnabled(userId, env = process.env) {
  return env.NODE_ENV === 'test' && env.DB_NAME === 'gan_matching_m01_test' && env.DB_HOST === '127.0.0.1'
    && /^\d{5}$/.test(env.DB_PORT ?? '') && Number(env.DB_PORT) >= 10000 && Number(env.DB_PORT) <= 65535
    && fixtureUser.test(userId)
    && env.MATCHING_ML_SHADOW === 'synthetic-qa';
}

function demoAccountEnabled(userId, env = process.env) {
  return env.MATCHING_ML_DEMO_USER_ID === userId && demoCandidate.test(userId) && fixtureEnabled(userId, env);
}

function demoEnabled(userId, env = process.env) {
  return env.MATCHING_ML_DEMO_RERANK === '1' && demoAccountEnabled(userId, env);
}

function featureRow(snapshot) {
  return {
    reverse_fit: snapshot?.reverse_preference ?? null,
    goal_compatibility: snapshot?.goal_compatibility ?? null,
    shared_interest_count: snapshot?.shared_interest_count ?? null,
    missing_viewer_interests: snapshot?.viewer_interests_missing ?? null,
    missing_candidate_interests: snapshot?.subject_interests_missing ?? null,
  };
}

function predictBatch(rows, { manifest, checksum, timeout = 5000, launch = spawn }) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 256 || !/^[a-f0-9]{64}$/.test(checksum ?? '')
      || !manifest || !Number.isInteger(timeout) || timeout < 1 || timeout > 10000) {
    return Promise.reject(new Error('Invalid inference configuration'));
  }
  return new Promise((resolve, reject) => {
    const child = launch(process.env.MATCHING_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
      ['-m', 'ml.gan_matching.ml_cli', 'predict', manifest, '--sha256', checksum, '--shadow'],
      { cwd: root, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    let result = '';
    const timer = setTimeout(() => {
      reject(new Error('Inference timeout'));
      child.kill();
    }, timeout);
    child.on('error', () => { clearTimeout(timer); reject(new Error('Inference process unavailable')); });
    child.stdin.on('error', () => { /* child exit reports failures */ });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', text => {
      result += text;
      if (result.length > 16384) child.kill();
    });
    child.on('close', code => {
      clearTimeout(timer);
      try {
        if (code !== 0 || result.length > 16384) throw new Error('Bad inference result');
        const { probabilities } = JSON.parse(result);
        if (!Array.isArray(probabilities) || probabilities.length !== rows.length
          || probabilities.some(value => !Number.isFinite(value) || value < 0 || value > 1)) throw new Error('Bad result shape');
        resolve(probabilities);
      } catch { reject(new Error('Inference failed')); }
    });
    child.stdin.end(JSON.stringify({ feature_schema: schema, rows }));
  });
}

async function scoreOrder(rows, options) {
  const start = performance.now();
  const missing = rows.reduce((n, row) => n + Object.values(row).filter(v => v === null).length, 0);
  try {
    const prediction = await predictBatch(rows, options);
    const order = prediction.map((_, i) => i).sort((a, b) => prediction[b] - prediction[a] || a - b);
    return { order, report: { status: 'ok', elapsed_ms: performance.now() - start, candidates: rows.length, missing,
      moved: order.filter((index, position) => index !== position).length,
      overlap_top3: order.slice(0, 3).filter(index => index < 3).length } };
  } catch (error) {
    return { report: { status: error.message === 'Inference timeout' ? 'timeout' : 'error',
      elapsed_ms: performance.now() - start, candidates: rows.length, missing } };
  }
}

async function shadow(rows, options) {
  return (await scoreOrder(rows, options)).report;
}

function inferenceOptions(env) {
  return { manifest: env.MATCHING_SHADOW_MANIFEST, checksum: env.MATCHING_SHADOW_SHA256 };
}

async function rerankDemo(userId, { items, evidence }, env = process.env, options = inferenceOptions(env)) {
  if (!demoEnabled(userId, env) || !items.length || evidence?.length !== items.length
      || items.some(item => !demoCandidate.test(item.user?.user_id)) || evidence.some(entry => !entry?.snapshot)) return null;
  const { order, report } = await scoreOrder(evidence.map(entry => featureRow(entry.snapshot)), options);
  console.log('matching-synthetic-demo', JSON.stringify(report));
  return order ? order.map(index => items[index]) : null;
}

let pending = false;
function observeShadow(userId, result) {
  if (!fixtureEnabled(userId) || pending || !result.items.length || !result.evidence) return;
  pending = true;
  // Schedule after serving has been decided. Only aggregate telemetry leaves this path.
  void Promise.resolve().then(() => shadow(result.evidence.map(e => featureRow(e.snapshot)), inferenceOptions(process.env)))
    .then(report => console.log('matching-synthetic-shadow', JSON.stringify(report)))
    .catch(() => console.log('matching-synthetic-shadow error')).finally(() => { pending = false; });
}

module.exports = { fixtureEnabled, featureRow, predictBatch, shadow, observeShadow, demoAccountEnabled, demoEnabled, rerankDemo };
