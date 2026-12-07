import mongoose from 'mongoose';

import { isItemSize, validProductSize } from '../../../shared/sizes.mjs';
import { CATEGORIES, TONES } from '../../../shared/options.mjs';
export { CATEGORIES, TONES } from '../../../shared/options.mjs';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, required: true },
    sizeKey: { type: String, default: null, validate: { validator: v => v == null || isItemSize(v), message: 'Choose Small, Medium or Large' } },
    tone: { type: String, enum: TONES, default: 'natural' },      // colour, used for swatches + 3D view
    basePrice: { type: Number, required: true, min: 0 },          // price for the 3×5 ft size, in BDT
    discountPrice: { type: Number, min: 0, default: null },
    stock: { type: Number, required: true, min: 0, default: 0, validate: { validator: Number.isInteger, message: 'Stock must be a whole number' } },
    description: { type: String, default: '' },
    images: [{ type: String }],                                    // image URLs (add real photos later)
    // Tags used by the recommendation quiz: rooms (living, bedroom, balcony, door),
    // needs (light, privacy, outdoor) and budget (low, mid, high)
    tags: [{ type: String, lowercase: true, trim: true }],
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

productSchema.pre('validate', function () { if (!validProductSize(this.category,this.sizeKey)) this.invalidate('sizeKey','Choose a valid size for this category'); });

productSchema.index({ name: 'text', description: 'text' });

export default mongoose.model('Product', productSchema);
