import initialContent from '../data/aboutDefaults.js';

export const CLIENT_LOGO_REVISION = 2;
const PROFILE_LOGO_ASSETS = new Set(initialContent.clients.map(item => item.image));

export function mergeProfileClientLogos(existing = []) {
  // The previous release bundled 15 cropped logos with names like client-11.png.
  // Replace only those *bundled* samples. Any separately uploaded admin items remain.
  const custom = existing.filter(item => item?.image &&
    !/^\/about\/client-\d{2}\.png$/.test(item.image) &&
    !PROFILE_LOGO_ASSETS.has(item.image));
  return [...initialContent.clients.map(item => ({ ...item })), ...custom];
}

