const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseMusic, normalizeTrack, licenseUrl, jamendoUrl, musicColumns } = require('../modules/content/helpers/music');
const { createJamendoClient } = require('../modules/content/services/jamendo.client');

const raw = { id: '123', name: 'Bài thử', artist_name: 'Nghệ sĩ thử', duration: 90,
  audio: 'https://prod-1.storage.jamendo.com/?trackid=123', image: 'https://usercontent.jamendo.com/?trackid=123',
  license_ccurl: 'http://creativecommons.org/licenses/by/3.0/' };

function fixture(options = {}) {
  const values = new Map(); let calls = 0;
  const redis = { status: 'ready', get: async key => values.get(key), set: async (key, value) => values.set(key, value),
    incr: async key => { const value = Number(values.get(key) || 0) + 1; values.set(key, value); return value; }, expire: async () => {},
    eval: async (script, count, key, limit) => { const used = Number(values.get(key) || 0); if (used >= limit) return 0; values.set(key, used + 1); return 1; } };
  const fetcher = async () => { calls++; await new Promise(resolve => setTimeout(resolve, 5)); return { ok: true,
    json: async () => ({ headers: { status: 'success' }, results: [raw, { ...raw, id: '124', license_ccurl: 'https://creativecommons.org/licenses/by-nc-nd/4.0/' }] }) }; };
  const client = createJamendoClient({ redis, clientId: 'fixture-only', fetcher, ...options });
  return { client, redis, values, calls: () => calls };
}

test('Music selections validate exact shape, clip bounds and explicit removal', () => {
  assert.equal(parseMusic(undefined), undefined);
  assert.equal(parseMusic('null'), null);
  assert.deepEqual(parseMusic('{"track_id":"123","start":10,"duration":15}'), { track_id: '123', start: 10, duration: 15 });
  for (const value of [{}, [], '', 'bad', '0', { track_id: '123', start: -1, duration: 15 },
    { track_id: '123', start: 0, duration: 31 }, { track_id: '123', start: .5, duration: 15 },
    { track_id: '123', start: 0, duration: 15, audio_url: 'https://evil.test' }]) {
    assert.throws(() => parseMusic(value), { statusCode: 400 });
  }
  assert.deepEqual(musicColumns(null), { music_track_id: null, music_start: null, music_duration: null });
});

test('Provider rows require CC BY allowlist, valid duration and owned HTTPS audio hosts', () => {
  assert.equal(normalizeTrack(raw).license_url, 'https://creativecommons.org/licenses/by/3.0/');
  for (const license of ['https://creativecommons.org/licenses/by-nc/4.0/', 'https://creativecommons.org/licenses/by-nd/4.0/',
    'https://creativecommons.org/licenses/by-sa/4.0/', 'https://creativecommons.org.evil.test/licenses/by/4.0/']) assert.equal(licenseUrl(license), null);
  for (const url of ['http://jamendo.com/a', 'https://jamendo.com.evil.test/a', 'https://eviljamendo.com/a',
    'https://user:pass@jamendo.com/a', 'file:///a']) assert.equal(jamendoUrl(url), null);
  assert.equal(normalizeTrack({ ...raw, audio: 'https://evil.test/a' }), null);
  assert.equal(normalizeTrack({ ...raw, duration: 0 }), null);
});

test('Repeated and concurrent searches share cache, reject unsuitable licenses and resolve exact IDs', async () => {
  const f = fixture();
  const results = await Promise.all(Array.from({ length: 10 }, () => f.client.search('piano', 1)));
  assert.equal(f.calls(), 1);
  assert.equal(results[0].tracks.length, 1);
  await f.client.search('piano', 1); assert.equal(f.calls(), 1);
  assert.equal((await f.client.track('123')).track_id, '123');
  await assert.rejects(f.client.track('124'), { statusCode: 404 });
  await assert.rejects(f.client.track('../123'), { statusCode: 400 });
});

test('Monthly budget and per-user rate limits fail closed without affecting cache hits', async () => {
  const f = fixture({ monthlyLimit: 1 });
  await f.client.search('a', 1);
  await f.client.search('a', 1);
  await assert.rejects(f.client.search('b', 1), { statusCode: 429 });
  assert.equal(f.calls(), 1);
  for (let i = 0; i < 30; i++) await f.client.rateLimit('user-a');
  await assert.rejects(f.client.rateLimit('user-a'), { statusCode: 429 });
  await f.client.rateLimit('user-b');
  f.redis.status = 'end';
  await assert.rejects(f.client.search('a', 1), { statusCode: 503 });
});

test('Missing configuration, upstream failures and malformed payloads return controlled errors', async () => {
  await assert.rejects(fixture({ clientId: '' }).client.search('', 1), { statusCode: 503 });
  await assert.rejects(fixture({ fetcher: async () => { throw new Error('secret upstream URL'); } }).client.search('', 1),
    error => error.statusCode === 503 && !error.message.includes('secret'));
  await assert.rejects(fixture({ fetcher: async () => ({ ok: true, json: async () => ({ results: [] }) }) }).client.search('', 1), { statusCode: 503 });
});
