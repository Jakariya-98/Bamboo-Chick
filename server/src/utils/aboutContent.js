import initialContent from '../data/aboutDefaults.js';
import { ApiError } from './http.js';

const IMAGE_PATH = /^(?:\/(?:uploads|about)\/[\w.\-/%]+|https:\/\/[\w.\-~:/?#\[\]@!$&'()*+,;=%]+)$/i;
const limits = { values: 12, specialties: 12, stats: 6, projects: 30, clients: 400 };
const itemFields = {
  stats: ['value', 'label'],
  values: ['title', 'description', 'symbol'],
  specialties: ['title', 'description', 'number'],
  projects: ['title', 'category', 'image', 'alt'],
  clients: ['name', 'image']
};

function cleanText(value, name, max = 3500) {
  if (typeof value !== 'string') throw new ApiError(400, `${name} must be text.`);
  const text = value.trim();
  if (text.length > max) throw new ApiError(400, `${name} is too long (maximum ${max} characters).`);
  return text;
}
function cleanImage(value, name) {
  const image = cleanText(value, name, 2048);
  if (image && !IMAGE_PATH.test(image)) throw new ApiError(400, `${name} must be a site image path or HTTPS URL.`);
  return image;
}
function cleanGroup(value, name, shape) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError(400, `${name} must be an object.`);
  return Object.fromEntries(Object.keys(shape).map(field => {
    const val = value[field] ?? shape[field];
    return [field, field.toLowerCase().includes('image') ? cleanImage(val, `${name}.${field}`) : cleanText(val, `${name}.${field}`)];
  }));
}
export function validateContent(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'About page data must be an object.');
  const clean = {};
  for (const [section, template] of Object.entries(initialContent)) {
    if (body[section] === undefined) throw new ApiError(400, `Missing section: ${section}.`);
    if (Array.isArray(template)) {
      if (!Array.isArray(body[section]) || body[section].length > limits[section]) throw new ApiError(400, `${section} must contain no more than ${limits[section]} items.`);
      clean[section] = body[section].map((item, i) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) throw new ApiError(400, `${section}[${i}] must be an object.`);
        return Object.fromEntries(itemFields[section].map(field => {
          const value = item[field] ?? '';
          return [field, field === 'image' ? cleanImage(value, `${section}[${i}].${field}`) : cleanText(value, `${section}[${i}].${field}`, 1200)];
        }));
      });
    } else {
      clean[section] = cleanGroup(body[section], section, template);
    }
  }
  return clean;
}

