'use strict';

require('./matchingTestDatabase.cjs');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const express = require('express');
const jwt = require('jsonwebtoken');
const { sequelize, models } = require('../../utils/modelRegistry');
const datingRoutes = require('../../modules/dating/routes/dating.routes');
const aiConsentRoutes = require('../../modules/ai_data/routes/aiConsent.routes');
const { model } = require('../../modules/dating/helpers/bioGeminiRequest');
const { llmTimeout } = require('../../modules/dating/helpers/bioLlmRanking');
const { withBioFixtures } = require('./matchingBioEmbeddingQA.cjs');
const { groups } = require('../../../ml/matching_bio_eval/fixtures.json');

const nativeFetch = global.fetch;
const useRealGemini = process.env.MATCHING_GEMINI_LIVE_QA === '1';
const measure = useRealGemini && process.env.MATCHING_GEMINI_MEASURE_QA === '1';
const measurementTimeout = 8000;
const sampleCount = Number(process.env.MATCHING_GEMINI_QA_SAMPLES ?? 1);
const testPrecompute = process.env.MATCHING_GEMINI_PRECOMPUTE_TEST === '1';
const testInterests = process.env.MATCHING_BIO_INTERESTS_HTTP_TEST === '1';
const samplePauseMs = 15000;
const key = useRealGemini ? process.env.MATCHING_GEMINI_QA_KEY?.trim() : 'local-qa-key-placeholder';
const origin = 'https://generativelanguage.googleapis.com';
const qaHttpPorts = [18765, 27657, 37657, 48567];
const order = result => result.data.map(item => item.user.user_id);
const method = result => result.meta.matching_ai_method;

function describeNetworkFailure(error, signal) {
  if (signal.aborted) return 'timeout';
  const code = error.cause?.code ?? error.code;
  return typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? code : 'network error';
}

async function checkGeminiConnection() {
  const signal = AbortSignal.timeout(8000);
  const start = performance.now();
  try {
    const response = await nativeFetch(`${origin}/v1beta/models/${model}`, {
      headers: { 'x-goog-api-key': key }, redirect: 'error', signal,
    });
    // Consume the small metadata response to make the TLS connection reusable.
    await response.arrayBuffer();
    return `HTTP ${response.status}, ${Math.round(performance.now() - start)} ms`;
  } catch (error) {
    return `${describeNetworkFailure(error, signal)}, ${Math.round(performance.now() - start)} ms`;
  }
}

async function startApi() {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/dating', datingRoutes);
  app.use('/api/v1/settings/ai-consent', aiConsentRoutes);
  app.use((error, _req, res, _next) => {
    res.status(error.statusCode ?? 500).json({ message: error.message });
  });
  const denied = [];
  for (const port of qaHttpPorts) {
    const server = app.listen(port, '127.0.0.1');
    try {
      await once(server, 'listening');
      console.log(`QA API listening on 127.0.0.1:${port}.`);
      return server;
    } catch (error) {
      if (error.code !== 'EACCES' && error.code !== 'EADDRINUSE') throw error;
      denied.push(`${port} (${error.code})`);
    }
  }
  throw new Error(`Unable to open a QA API port on 127.0.0.1: ${denied.join(', ')}.`);
}

async function api(server, user, path, { body, status = 200, httpMethod, base = '/dating' } = {}) {
  const token = user && jwt.sign({ accountId: user, userId: user, role: 'USER' },
    process.env.JWT_ACCESS_SECRET, { expiresIn: '10m' });
  const response = await nativeFetch(`http://127.0.0.1:${server.address().port}/api/v1${base}${path}`, {
    method: httpMethod ?? (body ? 'POST' : 'GET'),
    headers: { ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && !(body instanceof FormData) && { 'Content-Type': 'application/json' }) },
    body: body instanceof FormData ? body : body && JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const payload = await response.json();
  assert.equal(response.status, status, payload.message);
  if (status === 200) assert.equal(payload.success, true);
  return payload;
}

function geminiResponse(indices, finishReason = 'STOP') {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify({ order: indices }) }] } }] });
}

async function runCases(server, { viewer, control, limit }, { sampleOnly = false } = {}) {
  delete process.env.MATCHING_BIO_QA_VIEWER;
  delete process.env.MATCHING_BIO_LLM_QA;
  process.env.MATCHING_BIO_LLM_QA_PROVIDER = 'gemini';
  const url = `/suggestions?limit=${limit}`;
  if (!sampleOnly) await api(server, null, url, { status: 401 });
  const controlBefore = sampleOnly ? null : await api(server, control, url);
  const baseline = await api(server, viewer, url);
  const replay = `${url}&batch=${encodeURIComponent(baseline.meta.batch)}`;
  const discover = () => api(server, viewer, replay);
  process.env.MATCHING_BIO_QA_VIEWER = viewer;
  const embedding = await discover();
  assert.equal(method(embedding), 'embedding');

  if (useRealGemini && !sampleOnly) console.log(`Gemini model preflight: ${await checkGeminiConnection()}.`);
  if (measure && !sampleOnly) console.log(`Gemini measurement mode: one QA request may wait up to ${measurementTimeout} ms (standard limit: ${llmTimeout} ms).`);
  let mode = useRealGemini ? 'live' : 'reverse';
  let calls = 0;
  let timeoutObserved = false;
  let liveDetail;
  let liveStatus;
  let liveRequestMs;
  let sentTexts = [];
  global.fetch = async (address, options) => {
    if (new URL(address).origin !== origin) return nativeFetch(address, options);
    calls++;
    assert.equal(address, `${origin}/v1beta/models/${model}:generateContent`);
    assert.ok(options.headers['x-goog-api-key'] === key, 'Unexpected Gemini key header');
    const content = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    assert.ok(content.candidates.length >= 2 && content.candidates.length <= 10);
    assert.ok(!options.body.includes(viewer) && !options.body.includes(control));
    assert.ok(!options.body.includes('example.test'));
    sentTexts = content.candidates.map(candidate => candidate.profile);
    if (mode === 'live') {
      // Extend only the provider fetch for this diagnostic. The remaining cases use the app's signal.
      const signal = measure ? AbortSignal.timeout(measurementTimeout) : options.signal;
      const start = performance.now();
      try {
        const response = await nativeFetch(address, { ...options, signal });
        liveStatus = response.status;
        liveDetail = `HTTP ${liveStatus}`;
        if (!response.ok) {
          await response.body?.cancel();
          return response;
        }
        const body = await response.text();
        return { status: response.status, ok: true, json: async () => JSON.parse(body) };
      } catch (error) {
        const failure = describeNetworkFailure(error, signal);
        liveDetail = liveDetail ? `${liveDetail}, ${failure} while reading response` : failure;
        throw error;
      } finally {
        liveRequestMs = performance.now() - start;
      }
    }
    if (mode === 'quota' || mode === 'error') return new Response(null, { status: mode === 'quota' ? 429 : 503 });
    if (mode === 'timeout') {
      try {
        await delay(4000, undefined, { signal: options.signal });
      } catch (error) {
        timeoutObserved = options.signal.aborted;
        throw error;
      }
    }
    const indices = content.candidates.map(candidate => candidate.index);
    if (mode === 'invalid') indices[1] = indices[0];
    return geminiResponse(indices.reverse());
  };
  try {
    process.env.MATCHING_BIO_LLM_QA = '1';
    process.env.MATCHING_GEMINI_QA_KEY = key;
    const start = performance.now();
    const gemini = await discover();
    const endToEndMs = performance.now() - start;
    const elapsed = Math.round(endToEndMs);
    if (sampleOnly && calls === 0) {
      const fallback = method(gemini);
      assert.ok(fallback === 'embedding' || fallback === undefined);
      assert.deepEqual(order(gemini), order(fallback === 'embedding' ? embedding : baseline));
      return { passed: false, liveDetail: 'Gemini not reached', endToEndMs, fallback };
    }
    assert.equal(calls, 1, 'Expected one Gemini call through the application');
    if (!sampleOnly && liveRequestMs !== undefined) {
      console.log(`Gemini ranking request: ${liveDetail}, ${Math.round(liveRequestMs)} ms, ${sentTexts.length} fixture profiles.`);
    }
    const passed = method(gemini) === 'embedding-gemini';
    if (useRealGemini && !passed) {
      assert.equal(method(gemini), 'embedding');
      assert.deepEqual(order(gemini), order(embedding));
      const status = liveDetail ?? 'request did not reach fetch';
      if (!sampleOnly) console.log(`Gemini live fell back to embedding (${status}, ${elapsed} ms end-to-end).`);
    } else {
      assert.ok(passed, 'Gemini mock ranking was not applied');
      assert.deepEqual(new Set(order(gemini)), new Set(order(embedding)));
      assert.deepEqual(order(gemini).slice(10), order(embedding).slice(10));
      if (mode !== 'live') assert.notDeepEqual(order(gemini), order(embedding));
    }
    if (sampleOnly) {
      assert.ok(Number.isFinite(liveRequestMs), 'The sample did not reach Gemini');
      return { passed, liveStatus, liveDetail, liveRequestMs, endToEndMs, candidates: sentTexts.length };
    }
    if (passed && measure) {
      const budget = liveRequestMs > llmTimeout ? 'exceeds' : 'within';
      console.log(`PASS Gemini measurement: valid ranking applied in QA (${elapsed} ms end-to-end). Provider time ${budget} the ${llmTimeout} ms standard limit.`);
    } else if (passed) {
      console.log(`PASS Gemini ${mode === 'live' ? 'live' : 'mock'} through GET /suggestions (${elapsed} ms).`);
    }

    const controlReplay = `${url}&batch=${encodeURIComponent(controlBefore.meta.batch)}`;
    const controlAfter = await api(server, control, controlReplay);
    assert.equal(method(controlAfter), undefined);
    assert.deepEqual(order(controlAfter), order(controlBefore));
    assert.equal(calls, 1);
    delete process.env.MATCHING_GEMINI_QA_KEY;
    assert.equal(method(await discover()), 'embedding');
    assert.equal(calls, 1);
    process.env.MATCHING_GEMINI_QA_KEY = key;

    for (const fault of ['quota', 'error', 'invalid', 'timeout']) {
      mode = fault;
      const fallback = await discover();
      assert.equal(method(fallback), 'embedding', fault);
      assert.deepEqual(order(fallback), order(embedding), fault);
    }
    assert.equal(timeoutObserved, true);
    console.log('PASS missing key, HTTP 429/503, invalid order and a 2.5-second timeout fall back to embedding.');

    mode = 'reverse';
    // Select cards with distinct non-empty fixture bios that actually reached Gemini.
    const sent = embedding.data.filter(item => item.bio && sentTexts.some(text => text.startsWith(item.bio)));
    assert.ok(sent.length >= 4);
    const [blockCard, skipCard] = sent;
    const blocked = blockCard.user.user_id;
    const skipped = skipCard.user.user_id;
    await models.UserBlock.create({ blocker_id: blocked, blocked_id: viewer });
    const swipe = await api(server, viewer, '/swipe', { body: { swiped_id: skipped, direction: 'LEFT' } });
    assert.equal(swipe.data.direction, 'LEFT');
    const after = await discover();
    assert.equal(method(after), 'embedding-gemini');
    assert.ok(!order(after).includes(blocked) && !order(after).includes(skipped));
    assert.ok(!sentTexts.some(text => text.startsWith(blockCard.bio) || text.startsWith(skipCard.bio)));
    console.log('PASS separate account, block and skip. Both excluded bios stayed out of the Gemini request.');
    return passed;
  } finally {
    global.fetch = nativeFetch;
    delete process.env.MATCHING_GEMINI_QA_KEY;
  }
}

function printLatency(label, times) {
  if (times.length === 0) return;
  const sorted = times.slice().sort((a, b) => a - b);
  const percentile = rank => Math.round(sorted[Math.ceil(rank * sorted.length) - 1]);
  console.log(`${label} (${times.length}): p50 ${percentile(0.5)} ms, p95 ${percentile(0.95)} ms, max ${Math.round(sorted.at(-1))} ms.`);
}

async function runMeasurements(server) {
  console.log(`Gemini measurement: ${model}, ${sampleCount} planned rankings, ${samplePauseMs / 1000}s between samples, ${measurementTimeout} ms timeout.`);
  console.log(`Gemini model preflight: ${await checkGeminiConnection()}.`);
  const samples = [];
  let stopped = false;
  for (let index = 0; index < sampleCount; index++) {
    if (index > 0) await delay(samplePauseMs);
    const group = groups[index % groups.length];
    const viewerIndex = Math.floor(index / groups.length) % group.viewers.length;
    const result = await withBioFixtures(fixture => runCases(server, fixture, { sampleOnly: true }), { group, viewerIndex });
    samples.push(result);
    const label = `[${index + 1}/${sampleCount}] ${group.viewers[viewerIndex].id}`;
    if (result.liveRequestMs === undefined) {
      const outcome = result.fallback ?? 'rule-based ranking';
      console.log(`${label}: ${result.liveDetail}, ${outcome}; end-to-end ${Math.round(result.endToEndMs)} ms.`);
    } else {
      const status = result.passed ? 'valid ranking' : 'embedding fallback';
      console.log(`${label}, ${result.candidates} profiles: ${result.liveDetail}, ${status}; API ${Math.round(result.liveRequestMs)} ms, end-to-end ${Math.round(result.endToEndMs)} ms.`);
    }
    if ([400, 401, 403, 404, 429].includes(result.liveStatus)) {
      console.log(`Stopped sending rankings after HTTP ${result.liveStatus}. Summary includes attempts already made.`);
      stopped = true;
      break;
    }
  }
  const valid = samples.filter(row => row.passed);
  const providerCalls = samples.filter(row => row.liveRequestMs !== undefined).length;
  const withinBudget = valid.filter(row => row.liveRequestMs <= llmTimeout).length;
  const timelyEndToEnd = valid.filter(row => row.endToEndMs <= llmTimeout).length;
  console.log(`Gemini summary: attempted ${samples.length}/${sampleCount}; valid ${valid.length}/${samples.length}; provider fallback ${providerCalls - valid.length}/${samples.length}; provider not reached ${samples.length - providerCalls}/${samples.length}.`);
  console.log(`Valid within ${llmTimeout} ms: provider ${withinBudget}/${samples.length}, end-to-end ${timelyEndToEnd}/${samples.length}.`);
  printLatency('Provider latency for valid rankings', valid.map(row => row.liveRequestMs));
  printLatency('End-to-end latency for all attempts', samples.map(row => row.endToEndMs));
  return !stopped && valid.length > 0;
}

async function runPrecomputeCases(server, { viewer, control, limit }) {
  process.env.MATCHING_BIO_QA_VIEWER = viewer;
  process.env.MATCHING_BIO_LLM_QA = '0';
  process.env.MATCHING_BIO_LLM_QA_PROVIDER = 'gemini';
  process.env.MATCHING_BIO_GEMINI_PRECOMPUTE_QA = '1';
  process.env.MATCHING_GEMINI_QA_KEY = key;
  const url = `/suggestions?limit=${limit}`;
  const baseline = await api(server, viewer, url);
  const discover = () => api(server, viewer, `${url}&batch=${encodeURIComponent(baseline.meta.batch)}`);
  assert.equal(method(baseline), 'embedding');
  const gate = Promise.withResolvers();
  let calls = 0;
  let rejected = false;
  let liveDetail;
  global.fetch = async (address, options) => {
    if (new URL(address).origin !== origin) return nativeFetch(address, options);
    assert.equal(address, `${origin}/v1beta/models/${model}:generateContent`);
    assert.ok(options.headers['x-goog-api-key'] === key, 'Unexpected Gemini key header');
    const prompt = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    assert.ok(!options.body.includes(viewer) && !options.body.includes(control));
    calls++;
    if (calls === 1) {
      await gate.promise;
      if (useRealGemini) {
        try {
          const response = await nativeFetch(address, options);
          liveDetail = `HTTP ${response.status}`;
          rejected = !response.ok;
          return response;
        } catch (error) {
          liveDetail = describeNetworkFailure(error, options.signal);
          rejected = true;
          throw error;
        }
      }
      return geminiResponse(prompt.candidates.map(candidate => candidate.index).reverse());
    }
    return new Response(null, { status: 503 });
  };
  try {
    process.env.MATCHING_BIO_LLM_QA = '1';
    const start = performance.now();
    const first = await discover();
    const coldMs = Math.round(performance.now() - start);
    assert.equal(method(first), 'embedding');
    assert.deepEqual(order(first), order(baseline));
    assert.equal(calls, 1);
    assert.equal(method(await discover()), 'embedding');
    assert.equal(method(await api(server, control, url)), undefined);
    assert.equal(calls, 1);
    const releasedAt = performance.now();
    gate.resolve();
    let warm;
    let warmMs;
    do {
      await delay(150);
      const warmStart = performance.now();
      warm = await discover();
      warmMs = Math.round(performance.now() - warmStart);
    } while (method(warm) !== 'embedding-gemini' && !rejected && performance.now() - releasedAt < 21_000);
    assert.equal(method(warm), 'embedding-gemini', `No usable precomputed Gemini result (${liveDetail ?? 'no response'}).`);
    assert.deepEqual(new Set(order(warm)), new Set(order(baseline)));
    assert.deepEqual(order(warm).slice(10), order(baseline).slice(10));
    assert.equal(calls, 1);
    console.log(`PASS ${useRealGemini ? 'live' : 'mock'} Gemini precompute. First GET returned E5 in ${coldMs} ms, later GET used cached ranking in ${warmMs} ms.`);

    // Verify that a change to the viewer's bio alone invalidates the cache.
    const viewerProfile = await models.DatingProfile.findOne({ where: { user_id: viewer } });
    const originalBio = viewerProfile.bio;
    await models.DatingProfile.update({ bio: 'Tôi đang thử đi bộ ven sông và đọc sách vào cuối tuần.' }, { where: { user_id: viewer } });
    const altered = await discover();
    assert.equal(method(altered), 'embedding');
    assert.equal(calls, 2);
    await delay(100);
    assert.equal(method(await discover()), 'embedding');
    assert.equal(calls, 2);
    console.log('PASS viewer bio change, fallback after HTTP 503 and retry cooldown.');

    // Restore the old bio so the old cache entry would be applicable without membership checks.
    await models.DatingProfile.update({ bio: originalBio }, { where: { user_id: viewer } });
    assert.equal(method(await discover()), 'embedding-gemini');
    const [block, skip] = baseline.data.slice(0, 10).filter(row => row.bio).slice(0, 2);
    const blocked = block.user.user_id;
    const skipped = skip.user.user_id;
    await models.UserBlock.create({ blocker_id: blocked, blocked_id: viewer });
    await api(server, viewer, '/swipe', { body: { swiped_id: skipped, direction: 'LEFT' } });
    const filtered = await discover();
    assert.equal(method(filtered), 'embedding');
    assert.ok(!order(filtered).includes(blocked) && !order(filtered).includes(skipped));
    assert.equal(calls, 2);
    console.log('PASS blocked and skipped profiles remain excluded.');
  } finally {
    gate.resolve();
    global.fetch = nativeFetch;
    delete process.env.MATCHING_BIO_GEMINI_PRECOMPUTE_QA;
    delete process.env.MATCHING_GEMINI_QA_KEY;
  }
  return true;
}

async function runInterestCases(server, { viewer, control, limit }) {
  const url = `/suggestions?limit=${limit}`;
  const consentBase = '/settings/ai-consent';
  const scope = 'dating_bio_gemini';
  const consent = (user, granted, epoch, purpose = scope, status = 200) => api(server, user, '/scopes', {
    base: consentBase, httpMethod: 'PUT', body: { scope: purpose, granted, expected_epoch: epoch }, status,
  });
  const initial = await api(server, viewer, url);
  const discover = () => api(server, viewer, `${url}&batch=${encodeURIComponent(initial.meta.batch)}`);
  const [promoted, blocked, denied] = initial.data.map(row => row.user.user_id).filter(id => id !== control);
  assert.ok(denied);
  const setProfile = (user_id, bio, interest_tags = []) => models.DatingProfile.update(
    { bio, interest_tags, dating_goal: 'get_to_know' }, { where: { user_id } },
  );
  const viewerBio = 'Mình mê chụp ảnh và đạp xe';
  const promotedBio = 'Cuối tuần mình hay chụp ảnh và đạp xe';
  const blockedBio = 'Đoạn thử cho hồ sơ bị chặn';
  const deniedBio = 'Đoạn thử cho hồ sơ chưa đồng ý';
  await models.DatingProfile.update({ interest_tags: [] }, { where: { user_id: order(initial) } });
  await setProfile(viewer, viewerBio, ['photography', 'cycling']);
  await setProfile(promoted, promotedBio);
  await setProfile(blocked, blockedBio);
  await setProfile(denied, deniedBio, ['photography']);
  await consent(viewer, true, 0, 'dating_personalization');
  await models.UserBlock.create({ blocker_id: blocked, blocked_id: viewer });
  process.env.MATCHING_BIO_QA_VIEWER = viewer;
  process.env.MATCHING_GEMINI_QA_KEY = key;

  let mode = 'valid';
  let cancelled = false;
  let networkFaults = 0;
  const requests = [];
  const localRequests = [];
  let releaseGemini;
  const geminiGate = new Promise(resolve => { releaseGemini = resolve; });
  async function settledOrder() {
    const deadline = performance.now() + 8000;
    do {
      const result = await discover();
      if (result.meta.matching_ai_status !== 'pending') return result;
      await delay(80);
    } while (performance.now() < deadline);
    throw new Error('Bio ranking did not settle.');
  }
  global.fetch = async (address, options) => {
    const destination = new URL(address);
    if (destination.href === 'http://127.0.0.1:8765/score') {
      const input = JSON.parse(options.body);
      localRequests.push(input);
      if (mode === 'error') return new Response(null, { status: 503 });
      const preferredText = mode.startsWith('combined') ? deniedBio : 'chụp ảnh và đạp xe';
      return Response.json({ scores: input.candidates.map(text => text.includes(preferredText) ? 1 : 0) });
    }
    if (destination.origin !== origin) return nativeFetch(address, options);
    const input = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    requests.push(input.profiles);
    if (mode === 'error' || mode === 'combined-error') return new Response(null, { status: 503 });
    if (input.profiles.length === 2 && mode === 'combined-seven' && networkFaults++ === 0) {
      throw new TypeError('Simulated connection reset');
    }
    if (input.profiles.length === 2 && mode === 'combined-partial') return new Response(null, { status: 503 });
    if (input.profiles.length === 6 && mode === 'combined-slow') {
      await delay(3000, undefined, { signal: options.signal });
    }
    if (mode === 'timeout') {
      try {
        await delay(5000, undefined, { signal: options.signal });
      } finally {
        cancelled = options.signal.aborted;
      }
    }
    if (mode === 'valid') await geminiGate;
    const tags = [['photography', 'chụp ảnh'], ['cycling', 'đạp xe']];
    const profiles = input.profiles.map(({ index, bio }) => ({
      index, interests: tags.filter(([, evidence]) => bio.includes(evidence)).map(([tag, evidence]) => ({ tag, evidence })),
    }));
    if (input.profiles.length === 6) {
      if (mode === 'combined-unknown-tag') profiles[0].interests.push({ tag: 'unknown', evidence: 'đạp xe' });
      if (mode === 'combined-wrong-quote') profiles[0].interests.push({ tag: 'cooking', evidence: 'không có trong bio' });
      if (mode === 'combined-duplicate') profiles[0].interests.push({ tag: 'cycling', evidence: 'đạp xe' });
      if (mode === 'combined-all-invalid') {
        for (const profile of profiles) profile.interests = [{ tag: 'unknown', evidence: 'đạp xe' }];
      }
    }
    return Response.json({ candidates: [{ finishReason: 'STOP',
      content: { parts: [{ text: JSON.stringify({ profiles }) }] } }] });
  };
  try {
    const before = await api(server, viewer, '/scopes', { base: consentBase });
    assert.equal(before.data.scopes[scope], undefined);
    await consent(viewer, true, 0, scope, 403);
    process.env.MATCHING_BIO_INTEREST_NORMALIZATION_QA = '1';
    await consent(promoted, true, 0);
    await consent(blocked, true, 0);
    const fallback = await discover();
    assert.equal(method(fallback), 'declared-interests');
    assert.equal(fallback.meta.matching_ai_status, 'default');
    assert.equal(order(fallback)[0], denied);
    assert.equal(requests.length, 0, 'Behavioral consent alone must not send a bio');
    await consent(viewer, true, 0);
    const waiting = await discover();
    assert.equal(waiting.meta.matching_ai_status, 'pending');
    assert.deepEqual(order(waiting), order(fallback));
    releaseGemini();
    const applied = await settledOrder();
    assert.equal(method(applied), 'gemini-interests');
    assert.equal(applied.meta.matching_ai_status, 'applied');
    assert.equal(order(applied)[0], promoted);
    assert.ok(order(applied).includes(denied));
    assert.ok(!order(applied).includes(blocked));
    assert.deepEqual(requests, [[{ index: 0, bio: viewerBio }, { index: 1, bio: promotedBio }]]);
    console.log('PASS Bio ranking promoted a consenting profile with two shared interests above a profile with just one.');
    assert.notEqual(method(await api(server, control, url)), 'gemini-interests');
    assert.equal(requests.length, 1);

    await consent(promoted, false, 1);
    assert.deepEqual(order(await discover()), order(fallback));
    assert.equal(requests.length, 1, 'Revoked candidate must not use the cached result');
    await consent(promoted, true, 2);
    for (const fault of ['error', 'timeout']) {
      mode = fault;
      await setProfile(promoted, promotedBio + (fault === 'error' ? '.' : '!'));
      const scheduled = await discover();
      assert.equal(scheduled.meta.matching_ai_status, 'pending');
      assert.deepEqual(order(scheduled), order(fallback));
      const failed = await settledOrder();
      assert.equal(method(failed), 'declared-interests', fault);
      assert.deepEqual(order(failed), order(fallback), fault);
    }
    assert.equal(cancelled, true);
    assert.equal(requests.length, 3);

    await consent(viewer, false, 1);
    assert.equal(method(await discover()), 'declared-interests');
    assert.equal(requests.length, 3, 'Revoked viewer must not call Gemini');

    process.env.MATCHING_BIO_INTEREST_NORMALIZATION_QA = '0';
    await consent(promoted, false, 3);
    assert.notEqual(method(await discover()), 'gemini-interests');
    assert.equal(requests.length, 3);
    console.log('PASS Discover served before Gemini responded, then applied the background ranking. Verified separate consent, exclusions, 503, timeout, revocation and switch-off.');

    const previousPort = process.env.MATCHING_BIO_QA_PORT;
    const previousPreviewMode = process.env.MATCHING_PREVIEW_GEMINI_LIVE;
    const nativeInfo = console.info;
    try {
      process.env.MATCHING_BIO_QA_PORT = '8765';
      process.env.MATCHING_BIO_LOCAL_RANKING_QA = '1';
      mode = 'valid';
      assert.equal((await discover()).meta.matching_ai_status, 'pending');
      assert.equal(method(await settledOrder()), 'embedding');
      assert.equal(localRequests.length, 1);
      assert.ok(localRequests[0].viewer.includes(viewerBio));
      assert.ok(localRequests[0].candidates.some(text => text.includes(promotedBio)));
      assert.ok(localRequests[0].candidates.every(text => !text.includes(blockedBio)));
      assert.equal(requests.length, 3, 'Local ranking must not call Gemini');
      mode = 'error';
      await setProfile(promoted, promotedBio + ' Sáng thứ bảy.');
      assert.equal((await discover()).meta.matching_ai_status, 'pending');
      const offline = await settledOrder();
      assert.equal(method(offline), 'declared-interests');
      assert.deepEqual(order(offline), order(fallback));
      assert.equal(localRequests.length, 2);
      console.log('PASS Local background ranking with bio consent off, plus fallback when local embedding is unavailable.');

      process.env.MATCHING_BIO_INTEREST_NORMALIZATION_QA = '1';
      await consent(viewer, true, 2);
      await consent(promoted, true, 4);
      mode = 'combined';
      await setProfile(promoted, promotedBio + ' Sáng chủ nhật.');
      assert.equal((await discover()).meta.matching_ai_status, 'pending');
      const combined = await settledOrder();
      assert.equal(method(combined), 'embedding-gemini-interests');
      assert.equal(order(combined)[0], promoted);
      assert.equal(localRequests.length, 3);
      assert.equal(requests.length, 4);

      const summaries = [];
      const prefix = 'Discover Gemini ';
      process.env.MATCHING_PREVIEW_GEMINI_LIVE = '0';
      console.info = (message, ...args) => {
        if (typeof message === 'string' && message.startsWith(prefix)) summaries.push(JSON.parse(message.slice(prefix.length)));
        else nativeInfo(message, ...args);
      };
      mode = 'combined-error';
      await setProfile(promoted, promotedBio + ' Sáng thứ hai.');
      const combinedFallback = await settledOrder();
      assert.equal(method(combinedFallback), 'embedding');
      assert.equal(order(combinedFallback)[0], denied);
      assert.equal(localRequests.length, 4);
      assert.equal(requests.length, 6, 'A retryable first batch gets one retry');
      assert.equal(summaries.at(-1).normalized_candidates, 0);
      assert.equal(summaries.at(-1).used_gemini, false);
      console.log('PASS E5 supplied the initial ordering, Gemini refined it, and a Gemini error kept the E5 order.');

      const additional = order(initial).filter(id => ![promoted, blocked, denied, control].includes(id)).slice(0, 6);
      assert.equal(additional.length, 6);
      for (const [index, id] of additional.entries()) {
        await setProfile(id, `Hồ sơ mẫu số ${index + 1} thích xem phim.`);
        await consent(id, true, 0);
      }
      mode = 'combined-seven';
      const start = requests.length;
      assert.equal(method(await settledOrder()), 'embedding-gemini-interests');
      const [primary, extra, retry] = requests.slice(start);
      assert.deepEqual(requests.slice(start).map(batch => batch.length), [6, 2, 2]);
      assert.deepEqual(retry, extra);
      assert.equal(primary[0].bio, viewerBio);
      assert.equal(new Set([...primary, ...extra].map(row => row.bio)).size, 8);
      assert.ok([...primary, ...extra].every(row => row.bio !== deniedBio && row.bio !== blockedBio));
      assert.equal(networkFaults, 2);
      assert.equal(summaries.at(-1).eligible_candidates, 7);
      assert.equal(summaries.at(-1).normalized_candidates, 7);
      assert.equal(summaries.at(-1).attempts[1].error, 'network_error');
      console.log('PASS Gemini received seven eligible candidates in two batches and retried a connection error once.');

      mode = 'combined-partial';
      await setProfile(promoted, promotedBio + ' Sáng thứ ba.');
      const partialStart = requests.length;
      const partial = await settledOrder();
      assert.equal(method(partial), 'embedding-gemini-interests');
      assert.deepEqual(requests.slice(partialStart).map(batch => batch.length), [6, 2, 2]);
      assert.deepEqual(requests[partialStart + 1], requests[partialStart + 2]);
      assert.equal(summaries.at(-1).normalized_candidates, 5);
      assert.equal(summaries.at(-1).used_gemini, true);
      console.log('PASS a failed extra batch kept the valid first Gemini batch.');
      console.log('PASS preview diagnostics distinguish seven results, partial Gemini and no Gemini.');

      mode = 'combined-slow';
      delete process.env.MATCHING_PREVIEW_GEMINI_LIVE;
      await setProfile(promoted, promotedBio + ' Sáng thứ tư.');
      const shortTimeoutStart = requests.length;
      const shortTimeout = await settledOrder();
      assert.equal(method(shortTimeout), 'embedding');
      assert.deepEqual(requests.slice(shortTimeoutStart).map(batch => batch.length), [6, 6]);

      process.env.MATCHING_PREVIEW_GEMINI_LIVE = '0';
      await setProfile(promoted, promotedBio + ' Sáng thứ tư!');
      const longerTimeoutStart = requests.length;
      const longerTimeout = await settledOrder();
      assert.equal(method(longerTimeout), 'embedding-gemini-interests');
      assert.deepEqual(requests.slice(longerTimeoutStart).map(batch => batch.length), [6, 2]);
      const slowerSummary = summaries.at(-1);
      assert.equal(slowerSummary.timeout_ms, 5000);
      assert.equal(slowerSummary.normalized_candidates, 7);
      assert.ok(slowerSummary.attempts[0].elapsed_ms >= 2500);
      assert.ok(slowerSummary.attempts.every(attempt => attempt.valid));
      console.log('PASS a slow first batch caused E5 fallback at 2500 ms and produced a seven-candidate Gemini ranking at 5000 ms.');

      for (const variant of ['unknown-tag', 'wrong-quote', 'duplicate']) {
        mode = 'combined-' + variant;
        await setProfile(promoted, promotedBio + ' ' + variant);
        const testStart = requests.length;
        assert.equal(method(await settledOrder()), 'embedding-gemini-interests');
        assert.deepEqual(requests.slice(testStart).map(batch => batch.length), [6, 2]);
        const result = summaries.at(-1);
        assert.equal(result.timeout_ms, 5000);
        assert.equal(result.normalized_candidates, 7);
        assert.equal(result.attempts[0].discarded_interests, 1);
      }
      console.log('PASS three seven-candidate preview runs ignored a wrong tag, a wrong quote and a duplicate without falling back.');

      mode = 'combined-all-invalid';
      await setProfile(promoted, promotedBio + ' Sáng thứ năm.');
      const invalidStart = requests.length;
      assert.equal(method(await settledOrder()), 'embedding');
      assert.deepEqual(requests.slice(invalidStart).map(batch => batch.length), [6, 6]);
      assert.equal(summaries.at(-1).used_gemini, false);
      console.log('PASS completely invalid Gemini evidence still retries once and falls back to E5.');
    } finally {
      console.info = nativeInfo;
      if (previousPreviewMode === undefined) delete process.env.MATCHING_PREVIEW_GEMINI_LIVE;
      else process.env.MATCHING_PREVIEW_GEMINI_LIVE = previousPreviewMode;
      delete process.env.MATCHING_BIO_LOCAL_RANKING_QA;
      process.env.MATCHING_BIO_QA_PORT = previousPort;
    }
  } finally {
    releaseGemini();
    global.fetch = nativeFetch;
    delete process.env.MATCHING_BIO_INTEREST_NORMALIZATION_QA;
    delete process.env.MATCHING_BIO_QA_VIEWER;
    delete process.env.MATCHING_GEMINI_QA_KEY;
  }
  return true;
}

async function runProfileCreationConsentCases(server, { viewer, control, limit }) {
  const previousPort = process.env.MATCHING_BIO_QA_PORT;
  const catalog = async user => (await api(server, user, '/catalog')).meta?.offer_bio_gemini_consent;
  const save = (user, choice, status = 200) => {
    const body = new FormData();
    body.set('bio', 'Mình thích đi xe đạp và nấu ăn.');
    body.set('bio_gemini_consent', choice);
    return api(server, user, '/profile', { httpMethod: 'PUT', body, status });
  };
  const state = async user => (await api(server, user, '/scopes', { base: '/settings/ai-consent' }))
    .data.scopes.dating_bio_gemini;

  await models.DatingProfile.destroy({ where: { user_id: [viewer, control] } });
  assert.equal(await catalog(viewer), undefined);
  await save(viewer, 'true', 403);
  await api(server, viewer, '/profile', { status: 404 });

  process.env.MATCHING_BIO_INTEREST_NORMALIZATION_QA = '1';
  try {
    assert.equal(await catalog(viewer), true);
    assert.equal(await catalog(control), true);
    await save(viewer, '1', 400);
    await api(server, viewer, '/profile', { status: 404 });
    await save(viewer, 'false');
    await save(control, 'true');
    assert.deepEqual(await state(viewer), { granted: false, epoch: 1 });
    assert.deepEqual(await state(control), { granted: true, epoch: 1 });
    assert.equal(await catalog(viewer), undefined);
    assert.equal(await catalog(control), undefined);
    await save(viewer, 'true');
    await save(control, 'false');
    assert.deepEqual(await state(viewer), { granted: false, epoch: 1 });
    assert.deepEqual(await state(control), { granted: true, epoch: 1 });

    process.env.MATCHING_BIO_QA_VIEWER = viewer;
    process.env.MATCHING_BIO_QA_PORT = '8765';
    process.env.MATCHING_BIO_LOCAL_RANKING_QA = '1';
    process.env.MATCHING_PREVIEW_GEMINI_LIVE = '1';
    process.env.MATCHING_GEMINI_QA_KEY = key;
    let geminiCalls = 0;
    global.fetch = async (address, options) => {
      if (new URL(address).origin === origin) {
        geminiCalls++;
        return new Response(null, { status: 503 });
      }
      assert.equal(new URL(address).pathname, '/score');
      const input = JSON.parse(options.body);
      return Response.json({ scores: input.candidates.map(() => 0.5) });
    };
    const url = `/suggestions?limit=${limit}`;
    let result = await api(server, viewer, url);
    const batch = encodeURIComponent(result.meta.batch);
    const deadline = performance.now() + 3000;
    while (result.meta.matching_ai_status === 'pending' && performance.now() < deadline) {
      await delay(80);
      result = await api(server, viewer, `${url}&batch=${batch}`);
    }
    assert.equal(method(result), 'embedding');
    assert.equal(geminiCalls, 0, 'A declined viewer must not call Gemini');

    await api(server, control, '/scopes', { base: '/settings/ai-consent', httpMethod: 'PUT',
      body: { scope: 'dating_bio_gemini', granted: false, expected_epoch: 1 } });
    assert.deepEqual(await state(control), { granted: false, epoch: 2 });
    assert.equal(await catalog(control), undefined);
    console.log('PASS Profile creation offers Gemini consent once; declining uses E5 and granting can be revoked.');
  } finally {
    global.fetch = nativeFetch;
    delete process.env.MATCHING_BIO_INTEREST_NORMALIZATION_QA;
    delete process.env.MATCHING_BIO_QA_VIEWER;
    delete process.env.MATCHING_BIO_LOCAL_RANKING_QA;
    delete process.env.MATCHING_PREVIEW_GEMINI_LIVE;
    delete process.env.MATCHING_GEMINI_QA_KEY;
    process.env.MATCHING_BIO_QA_PORT = previousPort;
  }
}

async function main() {
  assert.ok(key, 'Enter the Gemini key using the QA PowerShell script.');
  assert.ok(Number.isInteger(sampleCount) && sampleCount >= 1 && sampleCount <= 30, 'QA sample count must be 1–30.');
  assert.ok(sampleCount === 1 || measure, 'Multiple samples require live measurement mode.');
  if (testInterests) {
    assert.equal(await models.Account.count(), 0, 'The dedicated QA database must be empty');
    const migration = require('../../database/migrations/20260032_matching_bio_gemini_consent');
    await migration.up(sequelize.getQueryInterface());
  }
  const server = await startApi();
  try {
    const run = testInterests ? runInterestCases : testPrecompute ? runPrecomputeCases : runCases;
    const passed = sampleCount > 1 ? await runMeasurements(server) : await withBioFixtures(fixture => run(server, fixture));
    if (testInterests) await withBioFixtures(fixture => runProfileCreationConsentCases(server, fixture));
    assert.equal(await models.Account.count(), 0);
    if (!passed) throw new Error(sampleCount > 1 ? 'Gemini measurement incomplete or no valid ranking. See the summary above.'
      : 'Live Gemini was not confirmed. See the Gemini status above.');
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => sequelize.close());
