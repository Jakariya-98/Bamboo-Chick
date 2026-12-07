/** Purchasable sizes shared by storefront, seller and order API. */
import { isCurtain, CATEGORIES } from './options.mjs';
export const CURTAIN_SIZES = Object.freeze([
  Object.freeze({ key: '3x5', label: '3×5 ft', multiplier: 1 }),
  Object.freeze({ key: '4x6', label: '4×6 ft', multiplier: 1.55 }),
  Object.freeze({ key: '5x7', label: '5×7 ft', multiplier: 2.2 })
]);
export const ITEM_SIZES = Object.freeze(['small','medium','large'].map(key=>Object.freeze({key,label:key[0].toUpperCase()+key.slice(1),multiplier:1})));
export const SIZES = Object.freeze([...CURTAIN_SIZES,...ITEM_SIZES]);
export const isItemSize = key => ITEM_SIZES.some(s=>s.key===key);
export function sizesForProduct(product) {
  if (isCurtain(product?.category)) return CURTAIN_SIZES;
  return ITEM_SIZES.filter(s=>CATEGORIES.includes(product?.category)&&s.key===product?.sizeKey);
}
export function supportsSize(product,key) { return sizesForProduct(product).some(s=>s.key===key); }
export function validProductSize(category,key) { return CATEGORIES.includes(category) && (isCurtain(category) ? key == null || key === '' : isItemSize(key)); }
export const SIZE_KEYS = Object.freeze(SIZES.map(s => s.key));
export function isStandardSize(key) { return SIZE_KEYS.includes(key); }
export function validatePurchaseOptions(item) {
  if (!isStandardSize(item?.sizeKey)) throw new Error('Choose an available product size.');
  if (item.category && CATEGORIES.includes(item.category) && (isCurtain(item.category) === isItemSize(item.sizeKey))) throw new Error('Size does not match the product category.');
  if (item.customSpecs != null) throw new Error('Standalone customization is no longer available. Add a standard product size instead.');
}
export function restoreCart(saved) {
  const items = [], removed = [];
  let total = 0;
  if (!Array.isArray(saved)) return { items, removed };
  for (const line of saved) {
    if (!line || !isStandardSize(line.sizeKey) || line.customSpecs != null) { removed.push(line); continue; }
    try { validatePurchaseOptions(line); } catch { removed.push(line); continue; }
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || typeof line.productId !== 'string') { removed.push(line); continue; }
    const existing = items.find(x => x.productId === line.productId && x.sizeKey === line.sizeKey);
    const count = Math.min(qty, 10 - (existing?.qty || 0), 20 - total);
    if (count <= 0) { removed.push(line); continue; }
    const { customSpecs, ...standard } = line;
    if (existing) existing.qty += count;
    else items.push({ ...standard, sizeLabel: SIZES.find(s=>s.key===line.sizeKey).label, qty: count });
    total += count;
    if (count < qty) removed.push(line);
  }
  return { items, removed };
}
