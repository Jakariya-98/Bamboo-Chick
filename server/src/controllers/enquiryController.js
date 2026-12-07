// Buyer-side customization quotations (ported from Bamboo-Chick v10).
// Buyers estimate a custom blind, submit a quotation request, follow it from the
// browser that created it (guest token) or a private link, and accept the quote.
import { createHash, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Enquiry from '../models/Enquiry.js';
import Product from '../models/Product.js';
import Counter from '../models/Counter.js';
import Setting from '../models/Setting.js';
import { notify } from '../utils/notifications.js';
import { requireGuest, guestHash } from '../middleware/guest.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { sendMail, managerEmail, publicUrl } from '../utils/mail.js';
import { isCurtain } from '../../../shared/options.mjs';

const fail = (msg) => { throw new ApiError(400, msg); };
const clean = (v, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// BDT per square foot. Final price is always confirmed by the manager in a formal quotation.
export const DEFAULT_CONFIG = {
  base: 100,
  finish: { Natural: 0, Varnish: 50, Paint: 50, Custom: 0 },
  border: { None: 0, 'With Lace': 20, 'With Fabric': 20, Custom: 0 },
  background: { None: 0, 'Markin Fabric': 0, 'Celluloid Paper': 0, 'Plastic Poly': 0, Custom: 0 },
  rolling: { 'Nylon Rope': 0, 'Cotton Rope': 0, Custom: 0 },
};
const configKeys = ['finish', 'border', 'background', 'rolling'];
const STANDARD_SIZES = ['5x5', '3x5', '6x7', '4x6', '5x7'];

// Admin-editable rates (ported from v10); falls back to the defaults above.
const rates = (setting) => setting.customRates || DEFAULT_CONFIG;
export const getOptions = asyncHandler(async (_req, res) => {
  const c = rates(await Setting.getStore());
  res.json(Object.fromEntries(configKeys.map((k) => [k, Object.keys(c[k])])));
});
export const getRates = asyncHandler(async (_req, res) => res.json(rates(await Setting.getStore())));
export const saveRates = asyncHandler(async (req, res) => {
  const c = req.body;
  if (!Number.isFinite(c.base) || c.base < 0) fail('Invalid base rate');
  const next = { base: c.base };
  for (const k of configKeys) {
    if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) fail('Missing ' + k);
    const entries = Object.entries(c[k]);
    if (!entries.length || entries.length > 40 || entries.some(([n, v]) => !n.trim() || n.length > 80 || /[.$]/.test(n) || ['__proto__', 'constructor', 'prototype'].includes(n) || !Number.isFinite(v) || v < 0)) fail('Invalid option rates');
    if (!Object.hasOwn(c[k], 'Custom')) fail(k + ' must keep a "Custom" option');
    next[k] = Object.fromEntries(entries);
  }
  const setting = await Setting.getStore();
  setting.customRates = next;
  await setting.save();
  res.json(next);
});

async function calculate(body) {
  const c = rates(await Setting.getStore());
  if (!mongoose.isValidObjectId(body.productId)) fail('Select a design');
  const p = await Product.findOne({ _id: body.productId, isActive: true });
  if (!p || !isCurtain(p.category)) fail('Select a custom blind design');
  if (!['standard', 'custom'].includes(body.sizeMode)) fail('Choose size type');
  if (!Array.isArray(body.pieces) || body.pieces.length !== 1) fail('Exactly one curtain configuration is required');
  if (!['Courier', 'Installation'].includes(body.delivery)) fail('Choose delivery method');
  let total = 0, qty = 0;
  const pieces = body.pieces.map((row) => {
    const width = Number(row.width), length = Number(row.length), q = Number(row.qty);
    if (!Number.isFinite(width) || !Number.isFinite(length) || width <= 0 || length <= 0 || width > 1000 || length > 1000 || !Number.isInteger(q) || q < 1 || q > 10000) fail('Enter valid dimensions and quantity');
    if (body.sizeMode === 'standard' && !STANDARD_SIZES.includes(`${width}x${length}`)) fail('Choose a standard size');
    let rate = c.base;
    const item = { width, length, qty: q, custom: clean(row.custom, 1000) };
    for (const k of configKeys) {
      if (!Object.hasOwn(c[k], row[k])) fail('Choose valid ' + k);
      item[k] = row[k];
      rate += c[k][row[k]];
    }
    if (configKeys.some((k) => item[k] === 'Custom') && !item.custom) fail('Describe custom options');
    total += width * length * q * rate;
    qty += q;
    return item;
  });
  const install = body.delivery === 'Installation';
  return {
    product: p._id,
    designCode: p.designCode || String(p._id),
    productName: p.name,
    sizeMode: body.sizeMode,
    pieces,
    delivery: body.delivery,
    estimate: Math.round(total + (install ? 300 * qty : 0)),
    estimateHigh: Math.round(total + (install ? 500 * qty : 0)),
  };
}

export const estimate = asyncHandler(async (req, res) => {
  const x = await calculate(req.body);
  res.json({ estimate: x.estimate, estimateHigh: x.estimateHigh });
});

function safe(e) { const x = e.toObject(); delete x.guestHash; delete x.quoteAccessHash; return x; }
function customerView(e) { const x = safe(e); delete x.actualCost; return x; }
const digest = (t) => createHash('sha256').update(t).digest('hex');

export const create = asyncHandler(async (req, res) => {
  const hash = requireGuest(req);
  const x = await calculate(req.body);
  const customer = {};
  for (const k of ['name', 'phone', 'email', 'house', 'floor', 'road', 'block', 'station', 'postOffice', 'district', 'address']) customer[k] = clean(req.body.customer?.[k]);
  if (!customer.name || !customer.address || !customer.district || !/^\+?[\d\s()-]{7,25}$/.test(customer.phone) || !/^\S+@\S+\.\S+$/.test(customer.email)) fail('Name, valid phone, email, address and district are required');
  const e = await Enquiry.create({
    ...x, customer, notes: clean(req.body.notes, 2000), guestHash: hash,
    reference: `BQ-${await Counter.next('enquiry')}`,
    history: [{ status: 'New Enquiry', at: new Date() }],
  });
  // The seller (and admin) must see the request in their dashboard, not only by e-mail.
  await Promise.all([
    notify({ role: 'seller', eventKey: `enquiry:${e._id}`, title: 'New customization request', message: `${e.reference} · ${e.productName} from ${customer.name}`, link: '/seller/requests' }),
    notify({ role: 'admin', eventKey: `enquiry:${e._id}`, title: 'New customization request', message: `${e.reference} · ${e.productName} from ${customer.name}`, link: '/admin/enquiries' }),
  ]);
  await Promise.all([
    sendMail(customer.email, `Bamboo Chick enquiry ${e.reference}`, `Thank you. Your enquiry ${e.reference} has been received. The manager will review it. View updates in the browser you used to order: ${publicUrl('/enquiries')}`),
    sendMail(managerEmail(), `New enquiry ${e.reference}`, `A custom enquiry is ready to review in the staff dashboard: ${e.reference}.`),
  ]);
  res.status(201).json(customerView(e));
});

// A buyer owns an enquiry through this browser's guest token or the private quotation link token.
async function owned(req) {
  const id = mongoose.isValidObjectId(req.params.id) ? req.params.id : null;
  const token = req.get('X-Quote-Token') || '';
  const hash = guestHash(req);
  const filters = [];
  if (hash) filters.push({ guestHash: hash });
  if (/^[a-f0-9]{64}$/.test(token)) filters.push({ quoteAccessHash: digest(token) });
  if (!id || !filters.length) throw new ApiError(404, 'Enquiry not found');
  const e = await Enquiry.findOne({ _id: id, $or: filters });
  if (!e) throw new ApiError(404, 'Enquiry not found');
  return e;
}

export const view = asyncHandler(async (req, res) => res.json(customerView(await owned(req))));
export const mine = asyncHandler(async (req, res) => {
  res.json((await Enquiry.find({ guestHash: requireGuest(req) }).sort('-createdAt')).map(customerView));
});

const BUYER_CANCEL = ['New Enquiry', 'Under Review', 'Quote Sent', 'Customer Accepted'];
const STAFF_FLOW = {
  'New Enquiry': ['Under Review', 'Rejected', 'Cancelled'],
  'Under Review': ['Rejected', 'Cancelled'],
  'Quote Sent': ['Rejected', 'Cancelled'],
  'Customer Accepted': ['In Production', 'Cancelled'],
  'In Production': ['Ready', 'Cancelled'],
  Ready: ['Dispatched', 'Cancelled'],
  Dispatched: ['Installed', 'Completed'],
  Installed: ['Completed'],
};

// Optimistic concurrency: two people acting on the same request must not silently overwrite each other.
async function commit(e) {
  try { await e.save(); } catch (err) {
    if (err?.name === 'VersionError') throw new ApiError(409, 'This request was just changed by someone else. Refresh and try again.');
    throw err;
  }
}
function move(e, status, note = '') {
  e.status = status;
  e.history.push({ status, at: new Date(), ...(note ? { note } : {}) });
}
// Persistent buyer notification stored on the enquiry (guests have no account).
function tellBuyer(e, title, message) {
  const at = new Date();
  e.buyerNotices.push({ key: `${e.status}:${+at}`, title, message, createdAt: at, readAt: null });
}
async function tellStaff(e, title, message, { seller = true } = {}) {
  await Promise.all([
    seller && notify({ role: 'seller', eventKey: `enquiry:${e._id}:${e.status}:${e.history.length}`, title, message, link: '/seller/requests' }),
    notify({ role: 'admin', eventKey: `enquiry:${e._id}:${e.status}:${e.history.length}`, title, message, link: '/admin/enquiries' }),
  ]);
}

export const accept = asyncHandler(async (req, res) => {
  const e = await owned(req);
  if (e.status !== 'Quote Sent' || e.quote.expires <= new Date() || e.quote.number !== req.body.number) fail('Quotation expired or changed. Refresh and request a new quotation.');
  move(e, 'Customer Accepted');
  await commit(e);
  await tellStaff(e, 'Quotation accepted', `${e.reference}: customer accepted ${e.quote.number}.`);
  await sendMail(managerEmail(), `Quotation accepted ${e.reference}`, `Customer accepted ${e.quote.number}. Review advance payment before production.`);
  res.json(customerView(e));
});

/* ---------- Buyer: cancel a customization order ---------- */
export const cancel = asyncHandler(async (req, res) => {
  const e = await owned(req);
  if (!BUYER_CANCEL.includes(e.status)) fail('Production has started, so this order can no longer be cancelled online. Please contact the seller.');
  const reason = clean(req.body.reason, 500) || 'No reason given';
  e.cancelReason = reason;
  e.cancelledBy = 'buyer';
  move(e, 'Cancelled', reason);
  tellBuyer(e, `${e.reference} cancelled`, 'Your customization order has been cancelled.');
  await commit(e);
  await tellStaff(e, 'Customization order cancelled', `${e.reference} was cancelled by the buyer: ${reason}`);
  await sendMail(managerEmail(), `Enquiry cancelled ${e.reference}`, `The customer cancelled ${e.reference}. Reason: ${reason}`);
  res.json(customerView(e));
});

/* ---------- Staff (seller + admin) ---------- */
export const list = asyncHandler(async (_req, res) => res.json((await Enquiry.find().sort('-createdAt')).map(safe)));
async function get(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Enquiry not found');
  const e = await Enquiry.findById(id);
  if (!e) throw new ApiError(404, 'Enquiry not found');
  return e;
}
export const staffDetail = asyncHandler(async (req, res) => res.json(safe(await get(req.params.id))));

// "Approve": the seller prices the request and publishes a formal quotation to the buyer.
export const sendQuote = asyncHandler(async (req, res) => {
  const e = await get(req.params.id);
  if (!['New Enquiry', 'Under Review', 'Quote Sent'].includes(e.status)) fail('This request can no longer be approved or revised.');
  const q = {};
  for (const k of ['goods', 'delivery', 'installation', 'customisation']) {
    const v = Number(req.body[k]);
    if (!Number.isFinite(v) || v < 0) fail('Invalid ' + k + ' amount');
    q[k] = v;
  }
  q.total = Math.round((q.goods + q.delivery + q.installation + q.customisation) * 100) / 100;
  if (q.total <= 0) fail('Quote must be greater than zero');
  q.number = `QT-${await Counter.next('quotation')}`;
  q.issued = new Date();
  q.expires = new Date(Date.now() + 10 * 86400000);
  q.terms = clean(req.body.terms, 3000) || '50% advance before production; balance after delivery and installation. Delivery schedule subject to measurement and quantity.';
  e.quote = q;
  const access = randomBytes(32).toString('hex');
  e.quoteAccessHash = digest(access);
  e.decisionNote = undefined;
  move(e, 'Quote Sent');
  tellBuyer(e, `${e.reference} approved`, `Your request was approved. Quotation ${q.number}: BDT ${q.total.toFixed(2)}. Open My orders to accept it.`);
  await commit(e);
  const emailSent = await sendMail(e.customer.email, `Bamboo Chick quotation ${q.number}`, `Your quotation ${q.number} for ${e.reference} is BDT ${q.total.toFixed(2)}, valid until ${q.expires.toISOString().slice(0, 10)}. Review the specifications, charges and terms and accept securely: ${publicUrl(`/quotation/${e._id}#${access}`)}`);
  res.json({ ...safe(e), emailSent });
});

export const reject = asyncHandler(async (req, res) => {
  const e = await get(req.params.id);
  if (!['New Enquiry', 'Under Review', 'Quote Sent'].includes(e.status)) fail('This request can no longer be rejected.');
  const reason = clean(req.body.reason, 500);
  if (!reason) fail('Give the customer a reason for the rejection.');
  e.decisionNote = reason;
  move(e, 'Rejected', reason);
  tellBuyer(e, `${e.reference} rejected`, `Your customization request was rejected: ${reason}`);
  await commit(e);
  await tellStaff(e, 'Customization request rejected', `${e.reference} was rejected: ${reason}`, { seller: false });
  const emailSent = await sendMail(e.customer.email, `Bamboo Chick ${e.reference} · Rejected`, `We are unable to take this customization request (${e.reference}). Reason: ${reason}`);
  res.json({ ...safe(e), emailSent });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const e = await get(req.params.id);
  const next = req.body.status;
  if (next === 'Rejected') fail('Use Reject so the customer receives a reason.');
  if (!STAFF_FLOW[e.status]?.includes(next)) fail('Invalid status transition');
  if (next === 'Completed' && req.body.cost !== undefined && req.body.cost !== null) {
    const cost = Number(req.body.cost);
    if (!Number.isFinite(cost) || cost < 0) fail('Invalid product cost');
    e.actualCost = cost;
  }
  if (next === 'Cancelled') { e.cancelledBy = 'seller'; e.cancelReason = clean(req.body.reason, 500) || 'Cancelled by seller'; }
  move(e, next, next === 'Cancelled' ? e.cancelReason : '');
  tellBuyer(e, `${e.reference} · ${next}`, `Your customization order is now: ${next}.`);
  await commit(e);
  await sendMail(e.customer.email, `Bamboo Chick ${e.reference} · ${e.status}`, `Your enquiry status is now ${e.status}. View it in your original browser: ${publicUrl('/enquiries')}`);
  res.json(safe(e));
});
