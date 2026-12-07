import { ApiError } from './http.js';

/** Explicit, exact production origins. No wildcard or implicit credentialed reflection. */
export function corsPolicy(env = process.env) {
  const raw = (env.CLIENT_URL || '').split(',').map(x => x.trim()).filter(Boolean);
  const origins = raw.length ? raw : env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  if (!origins.length) throw new Error('CLIENT_URL must specify an explicit production origin');
  for (const origin of origins) {
    let url;
    try { url = new URL(origin); } catch { throw new Error('CLIENT_URL contains an invalid origin'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin || (env.NODE_ENV === 'production' && url.protocol !== 'https:')) throw new Error('CLIENT_URL must contain exact origins (HTTPS in production)');
  }
  return { credentials: true, origin: (origin, callback) => {
    if (!origin || origins.includes(origin)) return callback(null, true);
    return callback(null, false);
  } };
}

/** Express 5 can leave req.body undefined. Keep multipart streams untouched. */
export function normalizeJsonBody(req, _res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is?.('multipart/form-data')) {
    if (req.body === undefined) req.body = {};
    if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) return next(new ApiError(400, 'Request body must be a JSON object'));
  }
  return next();
}

/** Strict booleans prevent the string "false" from authorizing a cancellation or fee. */
export function optionalBoolean(value, name, fallback = false) {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new ApiError(400, `${name} must be a boolean`);
  return value;
}
