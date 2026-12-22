const { createHmac, randomBytes } = require('node:crypto');
const ApiError = require('../../../utils/ApiError');

// Shared secret stays on the API/TURN servers. Only expiring credentials reach clients.
function getCallIceConfig(env = process.env, now = Date.now()) {
  const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
  const urls = (env.TURN_URLS || '').split(',').map(url => url.trim()).filter(Boolean);
  if (!urls.length && !env.TURN_SECRET) return { iceServers };
  if (!urls.length || !env.TURN_SECRET || urls.some(url => !/^turns?:[^\s/]+(?::\d+)?(?:\?transport=(?:udp|tcp))?$/.test(url))) {
    throw ApiError.internal('Cấu hình máy chủ cuộc gọi chưa hợp lệ.');
  }
  const expiresAt = Math.floor(now / 1000) + 3600;
  const username = `${expiresAt}:${randomBytes(12).toString('hex')}`;
  const credential = createHmac('sha1', env.TURN_SECRET).update(username).digest('base64');
  iceServers.push({ urls, username, credential });
  return { iceServers, expiresAt };
}

module.exports = { getCallIceConfig };
