const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;
const attemptsByIp = new Map();

function clientIp(request) {
  // Do not trust X-Forwarded-For unless Express is explicitly configured behind
  // a trusted proxy. This uses the socket address by default.
  return request.ip || request.socket?.remoteAddress || 'unknown';
}

function loginRateLimit(request, response, next) {
  const key = clientIp(request);
  const now = Date.now();
  let entry = attemptsByIp.get(key);
  if (!entry || entry.resetAt <= now) {
    for (const [ip, attempt] of attemptsByIp) {
      if (attempt.resetAt <= now) attemptsByIp.delete(ip);
    }
    if (!attemptsByIp.has(key) && attemptsByIp.size >= 10000) {
      attemptsByIp.delete(attemptsByIp.keys().next().value);
    }
    entry = { failures: 0, resetAt: now + WINDOW_MS };
    attemptsByIp.set(key, entry);
  }

  if (entry.failures >= MAX_FAILED_ATTEMPTS) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    response.set('Retry-After', String(retryAfter));
    return response.status(429).json({ status: 'error', message: 'Too many failed login attempts. Try again later.' });
  }

  response.once('finish', () => {
    if (response.statusCode === 401) entry.failures += 1;
    if (response.statusCode === 200) attemptsByIp.delete(key);
  });
  return next();
}

module.exports = { loginRateLimit };
