import assert from 'node:assert/strict';
import test from 'node:test';
import {
  quoteVersion,
  checkoutIdentity,
  identityMatches,
  cancelStatus,
  courierStatus,
  AWAITING,
} from '../server/src/utils/orderPolicy.js';
import { codeFor } from '../server/src/utils/otp.js';
import { validateContent } from '../server/src/utils/aboutContent.js';
import AboutPage from '../server/src/models/AboutPage.js';
import Review from '../server/src/models/Review.js';
import Product from '../server/src/models/Product.js';
import Order from '../server/src/models/Order.js';
import User from '../server/src/models/User.js';
import initial from '../server/src/data/aboutDefaults.js';
import { existsSync } from 'node:fs';

const customer = {
  name: 'QA',
  phone: '01700 001122',
  address: '10 Test Road',
  area: 'dhaka',
};
const payload = {
  attempt: crypto.randomUUID(),
  items: [{ productId: 'p', sizeKey: 'small', qty: 1 }],
  customer,
};
test('replayed attempts are private to one browser and bound to the order contents', () => {
  const key = checkoutIdentity('a', payload);
  assert.deepEqual(checkoutIdentity('a', structuredClone(payload)), key);
  assert.notEqual(checkoutIdentity('b', payload).checkoutKey, key.checkoutKey);
  for (const change of [
    { installation: true },
    { customer: { ...customer, address: 'changed' } },
    { items: [{ ...payload.items[0], qty: 2 }] },
  ])
    assert.notEqual(
      checkoutIdentity('a', { ...payload, ...change }).contents,
      key.contents,
    );
  assert.throws(
    () => checkoutIdentity('a', { ...payload, attempt: '' }),
    /Refresh/,
  );
});
test('requote includes line prices even if a compensating discount leaves the total equal', () => {
  const lines = [{ product: 'p', sizeKey: 'small', qty: 1, unitPrice: 45 }];
  const version = quoteVersion(lines, { total: 50, delivery: 5 });
  assert.notEqual(
    version,
    quoteVersion([{ ...lines[0], unitPrice: 46 }], { total: 50, delivery: 5 }),
  );
  assert.notEqual(version, quoteVersion(lines, { total: 51, delivery: 6 }));
});
const order = { orderNo: 'BC-1001', customer },
  valid = { ...customer, orderNo: ' bc-1001 ' };
test('support verification tolerates case, spacing and formatted phone numbers', () => {
  assert(
    identityMatches(order, {
      ...valid,
      address: '10   TEST ROAD',
      phone: '01700-001122',
    }),
  );
  for (const field of ['orderNo', 'phone', 'address'])
    for (const value of ['', null, 'wrong', {}])
      assert(!identityMatches(order, { ...valid, [field]: value }));
  assert(!identityMatches(null, valid));
});
for (const [status, want] of [
  ['Pending', 'Cancelled'],
  ['Cancellation requested', 'Cancelled'],
  ['Cancelled', 'Cancelled'],
  ['Packed', AWAITING],
  ['Shipped', AWAITING],
  [AWAITING, AWAITING],
])
  test('verified cancellation from ' + status, () =>
    assert.equal(cancelStatus(status), want),
  );
test('collected and delivered orders cannot be canceled', () => {
  for (const s of ['Picked up', 'Delivered'])
    assert.throws(() => cancelStatus(s), /unavailable/);
});
test('courier confirmation gates release and duplicate outcomes are harmless', () => {
  for (const s of ['Packed', 'Shipped', AWAITING, 'Picked up'])
    assert.equal(courierStatus(s, true), 'Picked up');
  assert.equal(courierStatus(AWAITING, false), 'Cancelled');
  assert.equal(courierStatus('Cancelled', false), 'Cancelled');
  for (const [s, v] of [
    ['Pending', true],
    ['Picked up', false],
    ['Packed', false],
    [AWAITING, 'false'],
  ])
    assert.throws(() => courierStatus(s, v));
});
test('all six issued codes differ within each workflow, including leading-zero codes', () => {
  for (let id = 0; id < 100; id++) {
    const codes = new Set();
    for (let generation = 0; generation <= 5; generation++)
      codes.add(
        codeFor(
          { _id: id, email: 'qa', role: 'admin', purpose: 'reset', generation },
          'qa secret',
        ),
      );
    assert.equal(codes.size, 6);
  }
});
test('editor accepts the full supplied About page and every bundled logo exists', () => {
  const result = validateContent(structuredClone(initial));
  assert.equal(result.clients.length, initial.clients.length);
  assert.deepEqual(result.projects, initial.projects);
  for (const item of result.clients) {
    assert(item.name.trim());
    if (item.image.startsWith('/about/'))
      assert(
        existsSync(new URL('../client/public' + item.image, import.meta.url)),
        item.image,
      );
  }
  const copy = new AboutPage();
  copy.content.hero.title = 'Edited';
  assert.notEqual(new AboutPage().content.hero.title, 'Edited');
});
test('About editor rejects malformed sections and overlong arrays without modifying the defaults', () => {
  const check = (change) => {
    const copy = structuredClone(initial);
    change(copy);
    assert.throws(
      () => validateContent(copy),
      (e) => e.status === 400,
    );
  };
  check((o) => delete o.hero);
  check((o) => (o.hero = []));
  check((o) => (o.hero.title = 'x'.repeat(4000)));
  check((o) => (o.clients = [null]));
  check((o) => (o.clients = Array(401).fill({})));
  check((o) => (o.clients[0].image = 'bad path'));
});
test('schema rejects incomplete receipts, fractional stock and out-of-range review stars', async () => {
  await assert.rejects(new Order({}).validate());
  await assert.rejects(
    new Product({
      name: 'a',
      category: 'Roman',
      basePrice: 1,
      stock: 1.5,
    }).validate(),
  );
  await assert.rejects(
    new Review({
      product: 'a'.repeat(24),
      name: 'QA',
      text: 'QA',
      stars: 6,
    }).validate(),
  );
  const staff = new User({
    name: 'QA',
    role: 'seller',
    password: 'private',
    email: 't@example.test',
  });
  assert(!('password' in staff.toJSON()));
});
import {
  unitPrice,
  estimateDeliveryDate,
  calculateTotals,
} from '../server/src/utils/pricing.js';
test('price and delivery defaults support zero discounts, absent delivery settings and empty carts', () => {
  assert.throws(() => unitPrice(50, 'retired-size'), /Unknown size/);
  assert.equal(unitPrice(50, 'small', 0), 0);
  assert.equal(unitPrice(50, 'small', -1), 50);
  const date = new Date(2026, 1, 1);
  assert.equal(estimateDeliveryDate({}, undefined, date).getDate(), 6);
  const settings = { vatRate: 0, installRate: 0, installVatRate: 0 };
  assert.equal(calculateTotals([], settings).total, 0);
  const zero = calculateTotals([{ qty: 1, unitPrice: 9 }], {
    ...settings,
    discount: { active: true },
  });
  assert.equal(zero.total, 9);
  assert.equal(zero.discount, 0);
});
