const { createHash } = require('node:crypto');
const ApiError = require('../../../utils/ApiError');
const { normalizeTrack, validTrackId } = require('../helpers/music');

const reserveScript = `local n=tonumber(redis.call('GET',KEYS[1]) or '0');
if n>=tonumber(ARGV[1]) then return 0 end
redis.call('INCR',KEYS[1]); redis.call('EXPIREAT',KEYS[1],ARGV[2]); return 1`;

function createJamendoClient({ redis, fetcher = fetch, clientId = process.env.JAMENDO_CLIENT_ID,
  monthlyLimit = Number(process.env.MUSIC_MONTHLY_REQUEST_LIMIT || 30000), now = Date.now } = {}) {
  const pending = new Map();
  const configured = () => typeof clientId === 'string' && /^[a-zA-Z0-9_-]{6,100}$/.test(clientId);
  const budget = Number.isSafeInteger(monthlyLimit) ? Math.max(1, Math.min(monthlyLimit, 35000)) : 30000;
  const namespace = createHash('sha256').update(clientId || '').digest('hex').slice(0, 16);

  async function command(work) {
    if (!redis || redis.status !== 'ready') throw new ApiError(503, 'Kho nhạc tạm thời chưa sẵn sàng. Bạn vẫn có thể đăng không kèm nhạc.');
    try { return await work(); }
    catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(503, 'Kho nhạc tạm thời chưa sẵn sàng. Vui lòng thử lại sau.');
    }
  }

  async function rateLimit(userId) {
    await command(async () => {
      const key = `music:rate:${userId}:${Math.floor(now() / 60000)}`;
      const used = await redis.incr(key);
      if (used === 1) await redis.expire(key, 120);
      if (used > 30) throw new ApiError(429, 'Bạn tìm nhạc quá nhanh. Hãy thử lại sau một phút.');
    });
  }

  async function query(params) {
    if (!configured()) throw new ApiError(503, 'Kho nhạc chưa được cấu hình. Bạn vẫn có thể đăng không kèm nhạc.');
    const encoded = new URLSearchParams({ format: 'json', audioformat: 'mp31', type: 'single albumtrack',
      ccnd: 'false', ccsa: 'false', ccnc: 'false', ...params });
    const key = `music:cache:${namespace}:${createHash('sha256').update(encoded.toString()).digest('hex')}`;
    return command(async () => {
      const cached = await redis.get(key);
      if (cached) {
        try { return JSON.parse(cached); } catch { /* Replace a damaged cache entry. */ }
      }
      if (pending.has(key)) return pending.get(key);
      const job = (async () => {
        const date = new Date(now());
        const month = date.toISOString().slice(0, 7);
        const expires = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 2) / 1000);
        const allowed = await redis.eval(reserveScript, 1, `music:budget:${namespace}:${month}`, budget, expires);
        if (!allowed) throw new ApiError(429, 'Kho nhạc đã đạt hạn mức truy vấn tháng này. Bạn vẫn có thể đăng không kèm nhạc.');
        encoded.set('client_id', clientId);
        let response, payload;
        try {
          response = await fetcher(`https://api.jamendo.com/v3.0/tracks/?${encoded}`, {
            signal: AbortSignal.timeout(8000), redirect: 'error', headers: { Accept: 'application/json' },
          });
          if (!response.ok) throw new Error('upstream');
          payload = await response.json();
        } catch { throw new ApiError(503, 'Chưa kết nối được kho nhạc. Vui lòng thử lại sau.'); }
        if (payload?.headers?.status !== 'success' || !Array.isArray(payload.results)) {
          throw new ApiError(503, 'Kho nhạc chưa trả kết quả hợp lệ. Vui lòng thử lại sau.');
        }
        // Never trust only upstream license filters. Validate every returned row.
        const result = { tracks: payload.results.map(normalizeTrack).filter(Boolean), more: payload.results.length === Number(params.limit) };
        await redis.set(key, JSON.stringify(result), 'EX', 600);
        return result;
      })();
      pending.set(key, job);
      try { return await job; } finally { pending.delete(key); }
    });
  }

  return {
    configured, rateLimit,
    search: (search, page) => query({ search, limit: '12', offset: String((page - 1) * 12), order: search ? 'relevance' : 'popularity_total' }),
    async track(id) {
      if (!validTrackId(id)) throw ApiError.badRequest('Mã bài nhạc không hợp lệ.');
      const { tracks } = await query({ id, limit: '1' });
      const track = tracks.find(track => track.track_id === id);
      if (!track) throw ApiError.notFound('Bài nhạc không còn khả dụng hoặc giấy phép không phù hợp. Hãy chọn bài khác.');
      return track;
    },
  };
}

module.exports = { createJamendoClient };
