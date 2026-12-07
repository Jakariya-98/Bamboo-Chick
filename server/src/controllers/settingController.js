import { validatePriceSettings } from '../utils/settingsPolicy.js';
import { notify } from '../utils/notifications.js';
import Setting from '../models/Setting.js';
import { validSiteImageUrl } from '../../../shared/rules.mjs';
import { ApiError, asyncHandler } from '../utils/http.js';
import { SIZES } from '../utils/pricing.js';

// GET /api/settings  (public) — the shop needs tax rates, delivery charges, offer and sizes
export const getSettings = asyncHandler(async (_req, res) => {
  const s = await Setting.getStore();
  res.json({ ...s.toObject(), sizes: SIZES });
});

// PUT /api/settings  (seller, admin) — "Add discounts" + tax settings
export const updateSettings = asyncHandler(async (req, res) => {
  const changes = validatePriceSettings(req.body);
  const s = await Setting.getStore();
  const previous = s.toObject().discount;
  for (const [key, value] of Object.entries(changes)) {
    if (typeof value === 'object') s.set(key, { ...s.toObject()[key], ...value });
    else s.set(key, value);
  }
  await s.save();
  if (s.discount.active && s.discount.pct > 0 && (!previous.active || previous.pct !== s.discount.pct || previous.minQty !== s.discount.minQty)) {
    await notify({ role: 'buyer', eventKey: `store-offer:${s.updatedAt.getTime()}`, title: 'New offer', message: `Get ${s.discount.pct}% off when buying ${s.discount.minQty} or more items.`, link: '/shop' });
  }
  res.json({ ...s.toObject(), sizes: SIZES });
});

// Admin-only branding, independent from seller price settings.
export const updateImages = asyncHandler(async (req,res) => {
  const changes = {};
  for (const key of ['loginImage','homeImage']) {
    if (req.body[key] === undefined) continue;
    if (!validSiteImageUrl(key, req.body[key])) throw new ApiError(400,'Use an HTTPS image URL or upload an image');
    changes[key] = req.body[key];
  }
  const s = await Setting.getStore(); s.set(changes); await s.save();
  res.json({ ...s.toObject(), sizes: SIZES });
});
