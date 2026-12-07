import mongoose from 'mongoose';
import { DEFAULT_WHY, SLIDE_LIMIT } from '../../../shared/homepage.mjs';
import { DEFAULT_IMAGES, SITE_IMAGE_VERSION } from '../../../shared/rules.mjs';

/**
 * Store-wide settings. There is only ever ONE document (key: 'store').
 * The seller edits these from the dashboard (taxes, delivery, discount offer).
 */
const settingSchema = new mongoose.Schema(
  {
    homeSlides: { type: [{ _id: false, productId: { type: String, required: true }, image: { type: String, default: '' } }], default: [], validate: v => v.length <= SLIDE_LIMIT },
    whyBamboo: { type: new mongoose.Schema({ eyebrow: String, title: String, description: String, stats: [{ _id: false, value: String, label: String }] }, { _id: false }), default: () => structuredClone(DEFAULT_WHY) },
    siteImageVersion: { type: Number, default: 0 },
    loginImage: { type: String, default: DEFAULT_IMAGES.loginImage },
    homeImage: { type: String, default: DEFAULT_IMAGES.homeImage },
    key: { type: String, default: 'store', unique: true },
    customRates: { type: mongoose.Schema.Types.Mixed, select: false },
    vatRate: { type: Number, default: 15, min: 0, max: 100 },        // % VAT on goods
    installVatRate: { type: Number, default: 5, min: 0, max: 100 },  // % VAT on installation service
    installRate: { type: Number, default: 350, min: 0 },             // BDT per item installed
    delivery: {
      dhaka: { type: Number, default: 120, min: 0 },
      outside: { type: Number, default: 250, min: 0 }
    },
    deliveryDays: {
      dhaka: { type: Number, default: 5, min: 0, validate: Number.isInteger },
      outside: { type: Number, default: 7, min: 0, validate: Number.isInteger }
    },
    discount: {
      active: { type: Boolean, default: true },
      minQty: { type: Number, default: 3, min: 1, validate: Number.isInteger },
      pct: { type: Number, default: 10, min: 0, max: 90 }
    }
  },
  { timestamps: true }
);

/** Returns the store settings, creating them with defaults the first time. */
settingSchema.statics.getStore = async function getStore() {
  // Existing installations may still have old URLs or product photos saved as branding.
  // Atomically reset both once; never overwrite later admin changes or explicit removal.
  const migrated = await this.findOneAndUpdate(
    { key: 'store', siteImageVersion: { $ne: SITE_IMAGE_VERSION } },
    { $set: { ...DEFAULT_IMAGES, siteImageVersion: SITE_IMAGE_VERSION } },
    { returnDocument: 'after', runValidators: true }
  ).select('+customRates');
  if (migrated) return migrated;
  const existing = await this.findOne({ key: 'store' }).select('+customRates');
  if (existing) return existing;
  try {
    return await this.create({ key: 'store', siteImageVersion: SITE_IMAGE_VERSION });
  } catch (err) {
    if (err.code === 11000) return this.getStore(); // created by a parallel request
    throw err;
  }
};

export default mongoose.model('Setting', settingSchema);
