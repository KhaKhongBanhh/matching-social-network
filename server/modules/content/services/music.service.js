const { createJamendoClient } = require('./jamendo.client');
const { parseMusic, musicColumns } = require('../helpers/music');
const ApiError = require('../../../utils/ApiError');

let instance;
const getClient = () => instance ||= createJamendoClient({ redis: require('../../../config/redis').redisClient });
const client = Object.fromEntries(['configured', 'rateLimit', 'search', 'track'].map(name => [name, (...args) => getClient()[name](...args)]));

async function prepareMusic(value) {
  const selection = parseMusic(value);
  if (!selection) return selection;
  const track = await client.track(selection.track_id);
  if (selection.start + selection.duration > track.duration) throw ApiError.badRequest('Đoạn nhạc vượt quá độ dài bài. Hãy chọn lại.');
  const { audio_url: _audio, ...metadata } = track;
  await require('../../../utils/modelRegistry').models.MusicTrack.upsert({ ...metadata, checked_at: new Date() });
  return selection;
}

module.exports = { client, prepareMusic, musicColumns };
