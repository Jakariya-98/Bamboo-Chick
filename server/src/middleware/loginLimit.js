/** Bounded per-IP fixed-window limiter. Use a shared limiter at the edge for multi-instance deployment. */
export function createLoginLimit({ max = 20, windowMs = 15 * 60_000, capacity = 10_000, now = Date.now } = {}) {
  const attempts = new Map();
  let nextSweep = 0;
  return (req, res, next) => {
    const time = now();
    if (time >= nextSweep) {
      for (const [key, value] of attempts) if (value.until <= time) attempts.delete(key);
      nextSweep = time + Math.min(windowMs, 60_000);
    }
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let record = attempts.get(key);
    if (record && record.until <= time) { attempts.delete(key); record = undefined; }
    if (!record && attempts.size >= capacity) {
      res.set('Retry-After', '60');
      return res.status(429).json({ message: 'Too many login attempts. Try again later.' });
    }
    if (!record) { record = { count: 0, until: time + windowMs }; attempts.set(key, record); }
    if (record.count >= max) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((record.until - time) / 1000))));
      return res.status(429).json({ message: 'Too many login attempts. Try again later.' });
    }
    record.count++;
    return next();
  };
}
