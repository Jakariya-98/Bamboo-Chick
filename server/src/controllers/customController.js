import mongoose from 'mongoose';
import { customOptions } from '../../../shared/customOptions.mjs';
import Product from '../models/Product.js';
import Enquiry from '../models/Enquiry.js';
import { requireGuest } from '../middleware/guest.js';
import { ApiError } from '../utils/http.js';
import { notify } from '../utils/notifications.js';

const Request = mongoose.model(
  'CustomRequest',
  new mongoose.Schema(
    {
      guest: { type: String, index: true, select: false },
      product: mongoose.Schema.Types.ObjectId,
      choices: { type: Map, of: String },
      productName: String,
      request: String,
      reply: String,
      readAt: Date,
    },
    { timestamps: true },
  ),
);

function message(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000)
    throw new ApiError(400, 'Enter a message of up to 2,000 characters.');
  return value.trim();
}
export async function create(req, res) {
  const guest = requireGuest(req);
  const product = await Product.findOne({ _id: req.params.id, isActive: true });
  if (!product) throw new ApiError(404, 'Product unavailable.');
  const choices = {};
  for (const [key, value] of Object.entries(req.body.choices || {})) {
    if (!value) continue;
    if (
      !Object.hasOwn(customOptions, key) ||
      !customOptions[key].includes(value)
    )
      throw new ApiError(400, 'Unknown workshop option.');
    choices[key] = value;
  }
  const record = await Request.create({
    guest,
    choices,
    product: product.id,
    productName: product.name,
    request: message(req.body.message),
  });
  await notify({
    role: 'seller',
    eventKey: 'custom:' + record.id,
    title: 'Customization request',
    message: product.name,
    link: '/seller/requests',
  });
  res.json({ id: record.id });
}
export async function list(req, res) {
  res.json(await Request.find().sort('-createdAt'));
}
export async function reply(req, res) {
  const record = await Request.findByIdAndUpdate(
    req.params.id,
    { $set: { reply: message(req.body.message), readAt: null } },
    { returnDocument: 'after' },
  );
  if (!record) throw new ApiError(404, 'Request unavailable.');
  res.json({ id: record.id });
}
// Buyer notifications for this browser: seller replies to messages plus every
// decision on the buyer's customization orders (approved, rejected, status changes).
export async function inbox(req, res) {
  const guest = requireGuest(req);
  const [rows, enquiries] = await Promise.all([
    Request.find({ guest, reply: { $type: 'string' } }).sort('-updatedAt'),
    Enquiry.find({ guestHash: guest, 'buyerNotices.0': { $exists: true } }),
  ]);
  const items = rows.map((row) => ({
    _id: row.id,
    title: row.productName,
    message: row.reply,
    link: '/product/' + row.product,
    readAt: row.readAt,
    createdAt: row.updatedAt,
  }));
  for (const e of enquiries)
    for (const n of e.buyerNotices)
      items.push({
        _id: `enq~${e.id}~${n.key}`,
        title: n.title,
        message: n.message,
        link: '/orders#custom',
        readAt: n.readAt || null,
        createdAt: n.createdAt,
      });
  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  res.json({ items: items.slice(0, 100), unread: items.filter((i) => !i.readAt).length });
}
export async function read(req, res) {
  const guest = requireGuest(req);
  const id = req.params.id;
  const now = new Date();
  if (id && id.startsWith('enq~')) {
    const [, enquiryId, key] = id.split('~');
    if (!mongoose.isValidObjectId(enquiryId)) throw new ApiError(404, 'Reply unavailable.');
    const result = await Enquiry.updateOne(
      { _id: enquiryId, guestHash: guest },
      { $set: { 'buyerNotices.$[n].readAt': now } },
      { arrayFilters: [{ 'n.key': key }], timestamps: false },
    );
    if (!result.matchedCount) throw new ApiError(404, 'Reply unavailable.');
    return res.json({ ok: true });
  }
  const filter = { guest, reply: { $type: 'string' } };
  if (id) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Reply unavailable.');
    filter._id = id;
  }
  const result = await Request.updateMany(filter, { $set: { readAt: now } });
  if (id && !result.matchedCount) throw new ApiError(404, 'Reply unavailable.');
  if (!id)
    await Enquiry.updateMany(
      { guestHash: guest },
      { $set: { 'buyerNotices.$[n].readAt': now } },
      { arrayFilters: [{ 'n.readAt': null }], timestamps: false },
    );
  res.json({ ok: true });
}
