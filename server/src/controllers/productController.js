import { notify } from '../utils/notifications.js';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { catalogueEntries, findResults, readSearchParams } from '../../../shared/search.mjs';
import { validProductSize } from '../../../shared/sizes.mjs';
import { CATEGORIES, isCurtain } from '../../../shared/options.mjs';
import { SIZES } from '../utils/pricing.js';

/** Adds { rating, reviewCount } to each product from visible reviews. */
async function withRatings(products) {
  const ids = products.map((p) => p._id);
  const stats = await Review.aggregate([
    { $match: { product: { $in: ids }, hidden: false } },
    { $group: { _id: '$product', rating: { $avg: '$stars' }, reviewCount: { $sum: 1 } } }
  ]);
  const byId = Object.fromEntries(stats.map((s) => [String(s._id), s]));
  return products.map((p) => {
    const s = byId[String(p._id)];
    return { ...p.toObject(), rating: s ? Math.round(s.rating * 10) / 10 : 0, reviewCount: s?.reviewCount || 0 };
  });
}

// GET /api/products?category=Roman&q=walnut&tone=walnut&size=4x6&min=1000&availability=in
export const listProducts = asyncHandler(async (req, res) => {
  const params = new URLSearchParams();
  for (const key of ['q','category','tone','size','availability','min','max','sort']) {
    if (typeof req.query[key] === 'string') params.set(key, req.query[key]);
  }
  const filters = readSearchParams(params);
  const filter = { isActive: true };
  const products = await Product.find(filter).sort({ createdAt: 1 });
  const matches = findResults(catalogueEntries(products), filters, SIZES).items.map(entry => entry.data);
  res.json(matches.length ? await withRatings(matches) : []);
});

// GET /api/products/:id
export const getProduct = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Product not found');
  const product = await Product.findById(req.params.id);
  if (!product || !product.isActive) throw new ApiError(404, 'Product not found');
  const [withRating] = await withRatings([product]);
  res.json(withRating);
});

// POST /api/products  (seller, admin)
export const createProduct = asyncHandler(async (req, res) => {
  const { name, category, sizeKey, tone, basePrice, discountPrice, stock, description, images, tags } = req.body;
  if (!CATEGORIES.includes(category) || !validProductSize(category,sizeKey)) throw new ApiError(400,'Choose a valid category and size');
  const product = await Product.create({ name, category, sizeKey: isCurtain(category) ? null : sizeKey, tone, basePrice, discountPrice, stock, description, images, tags });
  const notices = [];
  if (req.user.role === 'seller') {
    notices.push(notify({ role: 'buyer', eventKey: `arrival:${product._id}`, title: 'New Arrival', message: `${product.name} is now available.`, link: `/product/${product._id}` }));
    notices.push(notify({ role: 'admin', eventKey: `added:${product._id}`, title: 'New product added', message: `${req.user.name} added ${product.name}.`, link: `/product/${product._id}` }));
  }
  if (product.discountPrice != null && product.discountPrice < product.basePrice) notices.push(notify({ role: 'buyer', eventKey: `offer:${product._id}:initial`, title: 'New offer', message: `${product.name} is available at a discount.`, link: `/product/${product._id}` }));
  await Promise.all(notices);
  res.status(201).json(product);
});

// PUT /api/products/:id  (seller, admin) — "Change price rate" and "Update stock" stories
export const updateProduct = asyncHandler(async (req, res) => {
  const allowed = ['name', 'category', 'sizeKey', 'tone', 'basePrice', 'discountPrice', 'stock', 'description', 'images', 'tags', 'isActive'];
  const update = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  const before = await Product.findById(req.params.id);
  if (!before) throw new ApiError(404, 'Product not found');
  const category = update.category ?? before.category;
  if (Object.hasOwn(update,'category') && isCurtain(category) && !Object.hasOwn(update,'sizeKey')) update.sizeKey = null;
  const sizeKey = Object.hasOwn(update,'sizeKey') ? update.sizeKey : before.sizeKey;
  if (!CATEGORIES.includes(category) || !validProductSize(category,sizeKey)) throw new ApiError(400,'Choose a valid category and size');
  if (Object.hasOwn(update,'sizeKey') && isCurtain(category)) update.sizeKey=null;
  const product = await Product.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after', runValidators: true });
  if (!product) throw new ApiError(404, 'Product not found');
  if (product.isActive && product.discountPrice != null && product.discountPrice < product.basePrice &&
      (before?.discountPrice !== product.discountPrice || before?.basePrice !== product.basePrice || !before?.isActive)) {
    await notify({ role: 'buyer', eventKey: `offer:${product._id}:${product.updatedAt.getTime()}`, title: 'New offer', message: `${product.name} is available at a discount.`, link: `/product/${product._id}` });
  }
  if (req.user.role === 'seller' && before?.isActive && !product.isActive) await notify({ role: 'admin', eventKey: `removed:${product._id}:${product.updatedAt.getTime()}`, title: 'Product deleted', message: `${req.user.name} removed ${product.name}.`, link: '/admin' });
  res.json(product);
});

// DELETE /api/products/:id  (seller, admin) — soft delete so old orders still make sense
export const deleteProduct = asyncHandler(async (req, res) => {
  const before = await Product.findById(req.params.id);
  const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { returnDocument: 'after' });
  if (!product) throw new ApiError(404, 'Product not found');
  if (req.user.role === 'seller' && before?.isActive) await notify({ role: 'admin', eventKey: `removed:${product._id}:${product.updatedAt.getTime()}`, title: 'Product deleted', message: `${req.user.name} removed ${product.name}.`, link: '/admin' });
  res.json({ message: 'Product removed from the store' });
});

// POST /api/products/recommendations  { room, need, budget } — "Customized recommendations" story
export const recommend = asyncHandler(async (req, res) => {
  const { room, need, budget } = req.body;
  if (!room || !need || !budget) throw new ApiError(400, 'room, need and budget are required');

  const products = await Product.find({ isActive: true, stock: { $gt: 0 } });
  const score = (p) => (p.tags.includes(room) ? 3 : 0) + (p.tags.includes(need) ? 2 : 0) + (p.tags.includes(budget) ? 1 : 0);
  const picks = products
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map((x) => x.p);

  res.json(await withRatings(picks));
});
