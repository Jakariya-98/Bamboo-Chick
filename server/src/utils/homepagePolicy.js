import { ApiError } from './http.js';
import { SLIDE_LIMIT } from '../../../shared/homepage.mjs';
const reject = message => { throw new ApiError(400, message); };
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clean = (v, name, max) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) reject(`${name} is required (maximum ${max} characters).`);
  return v.trim();
};
export function validateWhy(input) {
  if (!object(input) || !Array.isArray(input.stats) || input.stats.length !== 3) reject('Exactly three statistic boxes are required.');
  return {
    eyebrow: clean(input.eyebrow, 'Section label', 80),
    title: clean(input.title, 'Heading', 140),
    description: clean(input.description, 'Description', 600),
    stats: input.stats.map((stat, i) => {
      if (!object(stat)) reject(`Invalid statistic ${i + 1}.`);
      return { value: clean(stat.value, `Statistic ${i + 1} value`, 24), label: clean(stat.label, `Statistic ${i + 1} label`, 120) };
    })
  };
}
export function validateSlides(input) {
  if (!Array.isArray(input) || input.length > SLIDE_LIMIT) reject(`Choose at most ${SLIDE_LIMIT} products.`);
  const seen = new Set();
  return input.map(entry => {
    if (!object(entry) || typeof entry.productId !== 'string' || !/^[a-f0-9]{24}$/i.test(entry.productId)) reject('Choose a valid product.');
    const productId = entry.productId.toLowerCase();
    if (seen.has(productId)) reject('A product can appear only once.');
    seen.add(productId);
    const image = entry.image ?? '';
    if (typeof image !== 'string' || (image !== '' && !/^\/uploads\/[a-zA-Z0-9-]+\.(jpg|png|webp|gif)$/.test(image))) reject('Upload a supported slider photo first.');
    return { productId, image };
  });
}
