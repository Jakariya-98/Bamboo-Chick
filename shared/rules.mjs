import { catalogueEntries, findResults } from './search.mjs';
export const DEFAULT_IMAGES = Object.freeze({
  loginImage: '/site-images/login.webp',
  homeImage: '/site-images/home.webp'
});
// Increment only for an explicitly requested replacement of both branding images.
export const SITE_IMAGE_VERSION = 1;
export function siteImageValue(field, value) {
  return typeof value === 'string' ? value : DEFAULT_IMAGES[field];
}
export function validSiteImageUrl(field, value) {
  if (value === DEFAULT_IMAGES[field] || value === '') return true;
  if (typeof value !== 'string') return false;
  if (value.startsWith('/')) return /^\/uploads\/site-[a-zA-Z0-9-]+\.(jpg|png|webp|gif)$/i.test(value);
  return validImageUrl(value);
}
export const VIDEO_LIMIT = 100_000_000;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export function passwordValid(role, password) {
  const min = role === 'admin' ? 15 : role === 'seller' ? 12 : Infinity;
  return typeof password === 'string' && password.length >= min && new TextEncoder().encode(password).length <= 72 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9\s]/.test(password);
}
export function validImageUrl(value) {
  if (value === '' || Object.values(DEFAULT_IMAGES).includes(value)) return true;
  if (typeof value !== 'string' || value.length > 2048) return false;
  if (/^\/uploads\/[a-zA-Z0-9.-]+\.(jpg|png|webp|gif)$/i.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}
export function searchProducts(products, query) {
  return findResults(catalogueEntries(products), {q:query,scope:'products'}).items.map(entry=>entry.data);
}
export const TONE_KEYS = ['natural','honey','walnut','charcoal','ivory'];
export function cartIdentity(line) { return JSON.stringify([line.productId,line.sizeKey]); }
export function excerpt(body, length = 160) { return body.length > length ? body.slice(0,length)+'…' : body; }
export function validVideoUpload(type, size) { return VIDEO_TYPES.includes(type) && Number.isInteger(size) && size > 0 && size <= VIDEO_LIMIT; }
