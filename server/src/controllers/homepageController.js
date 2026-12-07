import { stat } from 'node:fs/promises';
import path from 'node:path';
import Setting from '../models/Setting.js';
import Product from '../models/Product.js';
import { uploadDir } from '../middleware/upload.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { validateSlides, validateWhy } from '../utils/homepagePolicy.js';
import { productPhoto } from '../../../shared/homepage.mjs';

export const updateHomeSlides = asyncHandler(async (req, res) => {
  const slides = validateSlides(req.body?.slides);
  const products = await Product.find({ _id: { $in: slides.map(s => s.productId) }, isActive: true }).select('_id images').lean();
  const byId = new Map(products.map(p => [String(p._id), p]));
  for (const slide of slides) {
    const product = byId.get(slide.productId);
    if (!product) throw new ApiError(400, 'A selected product is no longer available. Remove it and try again.');
    if (slide.image) {
      const file = await stat(path.join(uploadDir, path.basename(slide.image))).catch(() => null);
      if (!file?.isFile() || file.size < 1 || file.size > 10 * 1024 * 1024) throw new ApiError(400, 'A slider photo is missing or too large. Upload it again.');
    } else if (!productPhoto(product)) throw new ApiError(400, 'Each selected product needs a photo. Upload one or add a product photo.');
  }
  const s = await Setting.getStore();
  s.set('homeSlides', slides);
  await s.save();
  res.json({ homeSlides: slides });
});
export const updateWhyBamboo = asyncHandler(async (req, res) => {
  const content = validateWhy(req.body?.whyBamboo);
  const s = await Setting.getStore();
  s.set('whyBamboo', content);
  await s.save();
  res.json({ whyBamboo: content });
});
