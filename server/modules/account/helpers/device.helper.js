/**
 * Parse User-Agent thành thông tin thiết bị dễ đọc
 * @param {string} userAgent - User-Agent header
 * @returns {{ device: string, browser: string, os: string, raw: string|null }}
 */
const parseDeviceInfo = (userAgent) => {
  if (!userAgent) return { device: 'Unknown', browser: 'Unknown', os: 'Unknown', raw: null };

  let device = 'Desktop';
  let os = 'Unknown';
  let browser = 'Unknown';

  // OS: kiểm tra mobile trước (UA iPhone chứa "Mac OS", UA Android chứa "Linux")
  if (/Android/i.test(userAgent)) { os = 'Android'; device = 'Mobile'; }
  else if (/iPhone|iPad|iPod/i.test(userAgent)) { os = 'iOS'; device = /iPad/i.test(userAgent) ? 'Tablet' : 'Mobile'; }
  else if (/Windows/i.test(userAgent)) os = 'Windows';
  else if (/Mac OS/i.test(userAgent)) os = 'macOS';
  else if (/Linux/i.test(userAgent)) os = 'Linux';

  // Browser: Edge/Opera chứa "Chrome", Chrome chứa "Safari"
  if (/Edg\//i.test(userAgent)) browser = 'Edge';
  else if (/OPR\//i.test(userAgent)) browser = 'Opera';
  else if (/Firefox\//i.test(userAgent)) browser = 'Firefox';
  else if (/Chrome\//i.test(userAgent)) browser = 'Chrome';
  else if (/Safari\//i.test(userAgent)) browser = 'Safari';

  return { device, browser, os, raw: userAgent };
};

module.exports = { parseDeviceInfo };

