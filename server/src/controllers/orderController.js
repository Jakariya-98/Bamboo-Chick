import {quoteVersion,checkoutIdentity,identityMatches,cancelStatus,courierStatus,AWAITING} from '../utils/orderPolicy.js';
import {guestHash,requireGuest} from '../middleware/guest.js';
import { optionalBoolean } from '../utils/requestPolicy.js';
import { notify } from '../utils/notifications.js';
import { validatePurchaseOptions, supportsSize } from '../../../shared/sizes.mjs';
import { ORDER_STATUS } from '../../../shared/options.mjs';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Setting from '../models/Setting.js';
import Counter from '../models/Counter.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { calculateTotals, estimateDeliveryDate, findSize, unitPrice, AREAS } from '../utils/pricing.js';

const MAX_ITEM_LIMIT = 10;
const MAX_TOTAL_CART_ITEMS = 20;

/**
 * Turns [{ productId, sizeKey, qty }] from the client into priced lines using
 * prices from the DATABASE (never trust prices sent by the browser).
 */
async function priceItems(rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) throw new ApiError(400, 'Cart is empty');

  let totalCartQuantity = 0;
  const perSize = new Map();
  for (const item of rawItems) {
    if (!item || typeof item.productId !== 'string') throw new ApiError(400, 'Invalid product');
    try { validatePurchaseOptions(item); } catch (e) { throw new ApiError(400, e.message); }
    const q = Number(item.qty || 0);
    if (!Number.isInteger(q) || q < 1) throw new ApiError(400, 'Quantity must be at least 1');
    const key=JSON.stringify([item.productId,item.sizeKey]);
    const count=(perSize.get(key)||0)+q;
    if(count>MAX_ITEM_LIMIT)throw new ApiError(400,`Maximum allowed quantity per product and size is ${MAX_ITEM_LIMIT}`);
    perSize.set(key,count);
    totalCartQuantity += q;
  }

  if (totalCartQuantity > MAX_TOTAL_CART_ITEMS) {
    throw new ApiError(400, `Total cart items cannot exceed ${MAX_TOTAL_CART_ITEMS} units`);
  }

  const ids = rawItems.map((i) => i.productId).filter((id) => mongoose.isValidObjectId(id));
  const products = await Product.find({ _id: { $in: ids }, isActive: true });
  const byId = Object.fromEntries(products.map((p) => [String(p._id), p]));

  return rawItems.map((i) => {
    const product = byId[String(i.productId)];
    if (!product) throw new ApiError(400, 'A product in your cart is no longer available');
    const size = findSize(i.sizeKey);
    if (!size || !supportsSize(product,i.sizeKey)) throw new ApiError(400, `Unavailable size for ${product.name}`);
    const qty = Math.floor(Number(i.qty));
    if (!(qty >= 1)) throw new ApiError(400, 'Quantity must be at least 1');
    if (qty > MAX_ITEM_LIMIT) {
      throw new ApiError(400, `Maximum allowed quantity per item and size is ${MAX_ITEM_LIMIT}`);
    }
    return {
      product: product._id,
      name: product.name,
      tone: product.tone,
      category: product.category,
      sizeKey: size.key,
      sizeLabel: size.label,
      unitPrice: unitPrice(product.basePrice, size.key, product.discountPrice),
      qty
    };
  });
}

function normaliseArea(area) {
  return AREAS.includes(area) ? area : 'dhaka';
}

async function loadOrder(id) {
  const query = mongoose.isValidObjectId(id) ? { _id: id } : { orderNo: id };
  const order = await Order.findOne(query);
  if (!order) throw new ApiError(404, 'Order not found');
  return order;
}

function setStatus(order, status) {
  order.status = status;
  order.statusHistory.push({ status });
}

// POST /api/orders/quote  { items, area, installation } — live cart calculator (public)
export const quote = asyncHandler(async (req, res) => {
  const lines = await priceItems(req.body.items);
  const settings = await Setting.getStore();
  const area = normaliseArea(req.body.area);
  const totals = calculateTotals(lines, settings, { area, installation: optionalBoolean(req.body.installation, 'Installation') });
  res.json({ lines, totals, version:quoteVersion(lines,totals), deliveryDate: estimateDeliveryDate(settings, area) });
});

// POST /api/orders  (buyer) — place order, reduce stock, generate slip
export const createOrder = asyncHandler(async (req, res) => {
  const { items, customer = {} } = req.body;
  const installation = optionalBoolean(req.body.installation, 'Installation');
  if (!customer || !['name','phone','address'].every(k=>typeof customer[k]==='string'&&customer[k].trim()&&customer[k].length<= (k==='address'?1000:150))) {
    throw new ApiError(400, 'Name, phone and address are required');
  }
  const area = normaliseArea(customer.area);
  if (!Array.isArray(items) || !items.length || items.some(i=>!i || typeof i!=='object')) throw new ApiError(400,'Cart is empty or invalid.');
  const guest=req.user ? undefined : requireGuest(req);
  const {checkoutKey,contents}=checkoutIdentity(req.user?String(req.user._id):guest,req.body);
  let replay=false;
  const order=await mongoose.connection.transaction(async()=>{
    const existing=await Order.findOne({checkoutKey});
    if(existing) {
      if(existing.contents!==contents)throw new ApiError(409,'This checkout was already used with different details.');
      replay=true; return existing;
    }
    const lines=await priceItems(items);
    const settings=await Setting.getStore();
    const pricing=calculateTotals(lines,settings,{area,installation});
    const version=quoteVersion(lines,pricing);
    if(req.body.version!==version)throw new ApiError(409,'Prices changed. Review the updated quote.');
    for(const line of lines) {
      const updated=await Product.findOneAndUpdate({_id:line.product,isActive:true,stock:{$gte:line.qty}},{$inc:{stock:-line.qty}});
      if(!updated)throw new ApiError(409,'Not enough stock for '+line.name);
    }
    const seq=await Counter.next('order');
    return Order.create({
      checkoutVersion:1,checkoutKey,contents,orderNo:'BC-'+seq,guest,buyer:req.user?.role==='buyer'?req.user._id:undefined,
      customer:{name:customer.name,phone:customer.phone,address:customer.address,area},
      items:lines,installation,pricing,deliveryDate:estimateDeliveryDate(settings,area),statusHistory:[{status:'Pending'}]
    });
  });
  if(!replay)
  await Promise.all([
    order.buyer && notify({ recipient: order.buyer, eventKey: `placed:${order._id}`, title: 'Order placed', message: `Your order ${order.orderNo} was placed successfully.`, link: `/orders/${order._id}` }),
    notify({ role: 'seller', eventKey: `placed:${order._id}`, title: 'New order', message: `A buyer placed order ${order.orderNo}.`, link: `/orders/${order._id}` }),
    notify({ role: 'admin', eventKey: `sold:${order._id}`, title: 'Product sold — order placed', message: `Order ${order.orderNo}: ${order.items.map(i => `${i.name} × ${i.qty}`).join(', ')}.`, link: `/orders/${order._id}` })
  ]);
  const receipt = order.toObject ? order.toObject() : {...order};
  delete receipt.guest; delete receipt.checkoutKey; delete receipt.contents;
  res.status(200).json(receipt);
});

// GET /api/orders/my  (buyer)
export const guestOrders = asyncHandler(async(req,res)=>{
  res.json(await Order.find({guest:requireGuest(req)}).sort('-createdAt').select('orderNo createdAt deliveryDate pricing.total status'));
});
export const myOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ buyer: req.user._id }).sort({ createdAt: -1 });
  res.json(orders);
});

// GET /api/orders/:id  (owner, seller, admin) — the order slip
export const getOrder = asyncHandler(async (req, res) => {
  if (!req.user) {
    const guest=guestHash(req);
    const order=guest && await Order.findOne({_id:req.params.id, guest});
    if (!order) throw new ApiError(404,'Receipt unavailable in this browser.');
    return res.json(order);
  }
  const order = await loadOrder(req.params.id);
  const isOwner = String(order.buyer) === String(req.user._id);
  if (!isOwner && !['seller', 'admin'].includes(req.user.role)) throw new ApiError(403, 'Not your order');
  res.json(order);
});

// PATCH /api/orders/:id/cancel-request  (buyer) { reason } — "Cancel order" story
export const requestCancel = asyncHandler(async (req, res) => {
  const order=await mongoose.connection.transaction(async()=>{
    const order=await loadOrder(req.params.id);
    if(!order.buyer || String(order.buyer)!==String(req.user._id))throw new ApiError(403,'Not your order');
    order.cancelReason=typeof req.body.reason==='string'?req.body.reason.slice(0,500):'';
    return transition(order,cancelStatus(order.status));
  });
  res.json(order);
});

// PATCH /api/orders/:id/guest-cancel  { reason } — the browser that placed the order may cancel it.
// Same rules as an account cancel: Pending cancels at once; Packed/Shipped waits for the courier.
export const guestCancel = asyncHandler(async (req, res) => {
  const guest = requireGuest(req);
  const order = await mongoose.connection.transaction(async () => {
    const query = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { orderNo: req.params.id };
    const found = await Order.findOne(query).select('+guest');
    if (!found || found.guest !== guest) throw new ApiError(404, 'Order not found in this browser.');
    found.cancelReason = typeof req.body.reason === 'string' ? req.body.reason.slice(0, 500) : '';
    if (found.status === 'Cancelled') throw new ApiError(409, 'This order is already cancelled.');
    // Pending orders become a request the seller approves or rejects in Cancellations;
    // Packed/Shipped orders wait for courier confirmation (also listed in Cancellations).
    const next = found.status === 'Pending' || found.status === 'Cancellation requested' ? 'Cancellation requested' : cancelStatus(found.status);
    return transition(found, next);
  });
  const cancelled = order.status === 'Cancelled';
  await Promise.all([
    notify({ role: 'seller', eventKey: `guest-cancel:${order._id}:${order.status}`, title: cancelled ? 'Order cancelled' : 'Cancellation requested', message: cancelled ? `Buyer order ${order.orderNo} has been cancelled.` : order.status === 'Cancellation requested' ? `Buyer asked to cancel ${order.orderNo}. Approve or reject it in Cancellations.` : `Buyer asked to cancel ${order.orderNo}; confirm with the courier.`, link: cancelled ? `/orders/${order._id}` : '/seller/cancellations' }),
    notify({ role: 'admin', eventKey: `guest-cancel:${order._id}:${order.status}`, title: cancelled ? 'Order cancelled' : 'Cancellation requested', message: `Order ${order.orderNo}: ${order.status}.`, link: `/orders/${order._id}` }),
  ]);
  const plain = order.toObject();
  delete plain.guest;
  res.json(plain);
});

// GET /api/orders?status=Pending  (seller, admin) — "Receive auto-generated order slips"
export const listOrders = asyncHandler(async (req, res) => {
  const status = req.query.status;
  if (status != null && status !== '' && !ORDER_STATUS.includes(status)) throw new ApiError(400, 'Choose a valid order status.');
  const filter = status ? { status } : {};
  const orders = await Order.find(filter).sort({ createdAt: -1 }).populate('buyer', 'name email');
  res.json(orders);
});

// PATCH /api/orders/:id/status  (seller, admin) { status: 'Shipped' | 'Delivered' }
export const updateStatus = asyncHandler(async (req, res) => {
  const order=await mongoose.connection.transaction(async()=>{
    const order=await loadOrder(req.params.id);
    const next=req.body.status;
    if(!({Pending:['Packed'],'Picked up':['Delivered']}[order.status]||[]).includes(next))
      throw new ApiError(400,'Cannot change status from '+order.status+' to '+next);
    setStatus(order,next); return order.save();
  });
  res.json(order);
});

// PATCH /api/orders/:id/cancel-decision  (seller, admin) { approve: true|false }
export const decideCancel = asyncHandler(async (req, res) => {
  const order=await mongoose.connection.transaction(async()=>{
    const order=await loadOrder(req.params.id);
    if(order.status!=='Cancellation requested')throw new ApiError(400,'No legacy cancellation request on this order');
    if(typeof req.body.approve!=='boolean')throw new ApiError(400,'Approve must be a boolean');
    return transition(order,req.body.approve?'Cancelled':'Pending');
  });
  if (order.status === 'Cancelled') await Promise.all([
    order.buyer && notify({ recipient: order.buyer, eventKey: `cancelled:${order._id}`, title: 'Order cancelled', message: `Your order ${order.orderNo} has been cancelled.`, link: `/orders/${order._id}` }),
    notify({ role: 'seller', eventKey: `cancelled:${order._id}`, title: 'Order cancelled', message: `Buyer order ${order.orderNo} has been cancelled.`, link: `/orders/${order._id}` })
  ]);
  res.json(order);
});

async function transition(order, next) {
  if(order.status===next)return order;
  if(next==='Cancelled')for(const line of order.items){
    const result=await Product.updateOne({_id:line.product},{$inc:{stock:line.qty}});
    if(result?.matchedCount===0)throw new ApiError(409,'A product record is missing. Stock restoration requires review.');
  }
  setStatus(order,next); await order.save(); return order;
}
async function verifiedOrder(details) {
  const order=typeof details.orderNo==='string' && await Order.findOne({orderNo:details.orderNo.trim().toUpperCase()});
  if(!identityMatches(order,details))throw new ApiError(404,'Order verification failed.');
  return order;
}
export const verifyReceipt=asyncHandler(async(req,res)=>res.json(await verifiedOrder(req.body)));
export const verifiedCancel=asyncHandler(async(req,res)=>{
  const order=await mongoose.connection.transaction(async()=>{
    const order=await verifiedOrder(req.body);
    return transition(order,cancelStatus(order.status));
  });
  res.json(order);
});
export const courierOutcome=asyncHandler(async(req,res)=>{
  const {reference,pickedUp}=req.body;
  if(typeof reference!=='string'||reference.trim().length<3||reference.length>200)throw new ApiError(400,'Enter the confirmation reference supplied by the courier.');
  const order=await mongoose.connection.transaction(async()=>{
    const row=await loadOrder(req.params.id);
    const next=courierStatus(row.status,pickedUp);
    if(row.status!==next)row.courierEvidence={reference:reference.trim(),recordedBy:req.user._id,at:new Date(),pickedUp};
    return transition(row,next);
  });
  res.json(order);
});
