const ApiError = require('../../../utils/ApiError');

const validTrackId = id => typeof id === 'string' && /^[1-9]\d{0,19}$/.test(id);

// A positive allowlist: variants with ND, SA, NC or jurisdiction-specific URLs
// are not silently admitted by a loose substring match.
function licenseUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\/creativecommons\.org\/licenses\/by\/(?:2\.0|2\.5|3\.0|4\.0)\/$/.test(value)) return null;
  return value.replace(/^http:/, 'https:');
}

function jamendoUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !(url.hostname === 'jamendo.com' || url.hostname.endsWith('.jamendo.com'))) return null;
    return url.href;
  } catch { return null; }
}

function normalizeTrack(raw) {
  if (!raw || !validTrackId(raw.id)) return null;
  const license = licenseUrl(raw.license_ccurl);
  const audio = jamendoUrl(raw.audio);
  const duration = Number(raw.duration);
  if (!license || !audio || !Number.isSafeInteger(duration) || duration < 5
    || duration > 86400 || typeof raw.name !== 'string' || !raw.name.trim()
    || typeof raw.artist_name !== 'string' || !raw.artist_name.trim()) return null;
  return { track_id: raw.id, title: raw.name.slice(0, 500), artist: raw.artist_name.slice(0, 500),
    duration, image_url: jamendoUrl(raw.image) || null,
    source_url: `https://www.jamendo.com/track/${raw.id}`, license_url: license, audio_url: audio };
}

function parseMusic(value, { optional = true } = {}) {
  if (value === undefined && optional) return undefined;
  if (typeof value === 'string') {
    if (value.length > 512) throw ApiError.badRequest('Lựa chọn nhạc không hợp lệ.');
    try { value = JSON.parse(value); } catch { throw ApiError.badRequest('Lựa chọn nhạc không hợp lệ.'); }
  }
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).some(key => !['track_id', 'start', 'duration'].includes(key))
    || !validTrackId(value.track_id) || !Number.isSafeInteger(value.start) || value.start < 0
    || value.start > 86400 || !Number.isSafeInteger(value.duration) || value.duration < 5 || value.duration > 30) {
    throw ApiError.badRequest('Chọn đoạn nhạc từ 5 đến 30 giây và điểm bắt đầu hợp lệ.');
  }
  return value;
}

const musicColumns = selection => selection ? {
  music_track_id: selection.track_id, music_start: selection.start, music_duration: selection.duration,
} : { music_track_id: null, music_start: null, music_duration: null };

function formatMusic(row) {
  const track = row.musicTrack;
  if (!row.music_track_id || !track) return null;
  return { track_id: track.track_id, title: track.title, artist: track.artist,
    image_url: track.image_url, source_url: track.source_url, license_url: track.license_url,
    duration: track.duration, start: row.music_start, clip_duration: row.music_duration };
}

module.exports = { validTrackId, licenseUrl, jamendoUrl, normalizeTrack, parseMusic, musicColumns, formatMusic };
