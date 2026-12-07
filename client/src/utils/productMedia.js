// Canonical filenames shipped with the site (case-sensitive on Linux).
const bundled = new Map([["img_20170708_001504.jpg", "IMG_20170708_001504.jpg"], ["img_20190827_212846.jpg", "IMG_20190827_212846.jpg"], ["img_20190827_213447.jpg", "IMG_20190827_213447.jpg"], ["img_20191027_122838.jpg", "IMG_20191027_122838.jpg"], ["img_9773.jpg", "IMG_9773.JPG"], ["img_9775.jpg", "IMG_9775.JPG"], ["img_9780.jpg", "IMG_9780.JPG"], ["img_9786.jpg", "IMG_9786.JPG"], ["img_9788.jpg", "IMG_9788.JPG"], ["img_9791.jpg", "IMG_9791.JPG"], ["img_9792.jpg", "IMG_9792.JPG"], ["img_9794.jpg", "IMG_9794.JPG"], ["img_9795.jpg", "IMG_9795.JPG"], ["img_9799.jpg", "IMG_9799.JPG"], ["img_9801.jpg", "IMG_9801.JPG"], ["img_9805.jpg", "IMG_9805.JPG"], ["img_9813.jpg", "IMG_9813.JPG"], ["img_9818.jpg", "IMG_9818.JPG"], ["img_9825.jpg", "IMG_9825.JPG"], ["img_9827.jpg", "IMG_9827.JPG"], ["img_9828.jpg", "IMG_9828.JPG"], ["img_9834.jpg", "IMG_9834.JPG"], ["img_9848.jpg", "IMG_9848.JPG"]]);
export function bundledProductPath(value) {
  const raw = String(value ?? '').trim().replace(/\\/g, '/');
  const relative = raw.replace(/^\/?products\//i, '');
  if (relative.includes('/')) return null;
  let name; try { name = decodeURIComponent(relative); } catch { name = relative; }
  const canonical = bundled.get(name.toLowerCase());
  return canonical ? '/products/' + encodeURIComponent(canonical) : null;
}
