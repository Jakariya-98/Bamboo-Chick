import { createHash } from 'node:crypto';
import { ApiError } from '../utils/http.js';
export function guestHash(req) {
  const token = req.get?.('X-Guest-Token') || '';
  return /^[a-f0-9]{64}$/.test(token) ? createHash('sha256').update(token).digest('hex') : null;
}
export function requireGuest(req) {
  const hash = guestHash(req);
  if (!hash) throw new ApiError(400, 'Guest access unavailable. Enable browser storage and retry.');
  return hash;
}
