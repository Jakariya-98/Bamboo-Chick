import { createHash } from 'node:crypto';
import { ApiError } from './http.js';

const digest = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function quoteVersion(lines, totals) {
  return digest([
    lines.map((l) => [String(l.product), l.sizeKey, l.qty, l.unitPrice]),
    totals,
  ]);
}
export function checkoutIdentity(owner, body) {
  if (
    typeof body.attempt !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(body.attempt)
  )
    throw new ApiError(400, 'Refresh checkout and review the quote.');
  return {
    checkoutKey: digest([owner, body.attempt]),
    contents: digest([
      body.items.map((i) => [i.productId, i.sizeKey, i.qty]),
      ...['name', 'address', 'phone', 'area'].map((k) => body.customer[k]),
      Boolean(body.installation),
    ]),
  };
}
const normalize = (value) =>
  typeof value === 'string'
    ? value.trim().toLowerCase().replace(/\s+/g, ' ')
    : '';
const phone = (value) => normalize(value).replace(/[ ()-]/g, '');
export function identityMatches(order, details) {
  return Boolean(
    order &&
    normalize(details.orderNo) &&
    phone(details.phone) &&
    normalize(details.address) &&
    normalize(order.orderNo) === normalize(details.orderNo) &&
    phone(order.customer.phone) === phone(details.phone) &&
    normalize(order.customer.address) === normalize(details.address),
  );
}
export const AWAITING = 'Awaiting courier confirmation';
export function cancelStatus(status) {
  if (['Pending', 'Cancellation requested', 'Cancelled'].includes(status))
    return 'Cancelled';
  if (['Packed', 'Shipped', AWAITING].includes(status)) return AWAITING;
  throw new ApiError(409, 'Picked up — cancellation unavailable.');
}
export function courierStatus(status, pickedUp) {
  if (typeof pickedUp !== 'boolean')
    throw new ApiError(400, 'Choose a courier outcome.');
  if (status === AWAITING) return pickedUp ? 'Picked up' : 'Cancelled';
  if (['Packed', 'Shipped'].includes(status) && pickedUp) return 'Picked up';
  if (
    (pickedUp && status === 'Picked up') ||
    (!pickedUp && status === 'Cancelled')
  )
    return status;
  throw new ApiError(
    409,
    'This outcome is unavailable for the current order status.',
  );
}
