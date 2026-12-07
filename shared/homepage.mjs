export const SLIDE_LIMIT = 25;
export const DEFAULT_WHY = Object.freeze({
  eyebrow: '01 — Why bamboo',
  title: 'Beautiful materials.\nA lighter footprint.',
  description: 'Explore natural bamboo and considered designs for everyday spaces.',
  stats: Object.freeze([
    Object.freeze({ value: 'Bamboo', label: 'curtains, lamps, crafts and decorations' }),
    Object.freeze({ value: '3 sizes', label: 'standard curtain dimensions' }),
    Object.freeze({ value: 'Local', label: 'delivery options across Bangladesh' })
  ])
});
export const whyContent = value => value && typeof value.title === 'string' && Array.isArray(value.stats) && value.stats.length === 3 ? value : DEFAULT_WHY;
export const productPhoto = product => (product?.images || []).find(value => typeof value === 'string' && value.trim()) || '';
export function visibleSlides(entries, products) {
  const byId = new Map((products || []).filter(p => p.isActive !== false).map(p => [String(p._id), p]));
  const seen = new Set();
  return (Array.isArray(entries) ? entries : []).flatMap(entry => {
    const id = String(entry?.productId || '');
    const product = byId.get(id);
    if (!product || seen.has(id)) return [];
    const image = entry.image || productPhoto(product);
    if (!image) return [];
    seen.add(id);
    return [{ product, image }];
  }).slice(0, SLIDE_LIMIT);
}
export const slideIndex = (index, length) => length ? ((index % length) + length) % length : 0;
export function moveSlide(entries, index, delta) {
  const target = index + delta;
  if (index < 0 || index >= entries.length || target < 0 || target >= entries.length) return entries;
  const next = [...entries];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
