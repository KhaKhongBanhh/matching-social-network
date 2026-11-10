function createRecoveryLimiter(max, { now = Date.now } = {}) {
  const buckets = new Map();
  const windowMs = 15 * 60 * 1000;
  return (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    const time = now(), key = req.ip;
    if (buckets.size >= 10000) {
      for (const [ip, bucket] of buckets) if (bucket.until <= time) buckets.delete(ip);
    }
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= time) {
      if (buckets.size >= 10000 && !bucket) {
        res.set('Retry-After', '60');
        return res.status(429).json({ success: false, message: 'Hệ thống đang bận. Vui lòng thử lại sau.' });
      }
      bucket = { count: 0, until: time + windowMs }; buckets.set(key, bucket);
    }
    if (bucket.count >= max) {
      res.set('Retry-After', String(Math.ceil((bucket.until - time) / 1000)));
      return res.status(429).json({ success: false, message: 'Bạn đã thử nhiều lần. Vui lòng chờ 15 phút rồi thử lại.' });
    }
    bucket.count++;
    next();
  };
}
module.exports = { createRecoveryLimiter };
