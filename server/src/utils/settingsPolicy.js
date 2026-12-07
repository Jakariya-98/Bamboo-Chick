import { ApiError } from './http.js';
const number = (value, min, max, integer = false) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value));
const invalid = key => { throw new ApiError(400, `Invalid setting: ${key}`); };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
/** Validate only recognized price settings and reject unknown nested keys. Branding is separate. */
export function validatePriceSettings(input) {
  if (!object(input)) invalid('body');
  const result = {};
  for (const key of ['vatRate', 'installVatRate', 'installRate']) {
    if (input[key] === undefined) continue;
    if (!number(input[key], 0, key === 'installRate' ? Number.MAX_SAFE_INTEGER : 100)) invalid(key);
    result[key] = input[key];
  }
  for (const key of ['delivery', 'deliveryDays', 'discount']) {
    const value = input[key];
    if (value === undefined) continue;
    if (!object(value)) invalid(key);
    const allowed = key === 'discount' ? ['active','pct','minQty'] : ['dhaka','outside'];
    for (const k of Object.keys(value)) {
      if (!allowed.includes(k)) invalid(`${key}.${k}`);
      const v = value[k];
      const ok = key === 'discount' ? k === 'active' ? typeof v === 'boolean' : k === 'pct' ? number(v,0,90) : number(v,1,Number.MAX_SAFE_INTEGER,true) : number(v,0,Number.MAX_SAFE_INTEGER,key === 'deliveryDays');
      if (!ok) invalid(`${key}.${k}`);
    }
    result[key] = Object.fromEntries(allowed.filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]]));
  }
  return result;
}
