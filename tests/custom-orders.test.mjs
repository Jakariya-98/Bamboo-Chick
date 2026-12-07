import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// Regression: a custom order was saved as an Enquiry but the seller screen only read CustomRequest.
test('seller customization screen lists the same records the buyer form creates', () => {
  assert.match(read('client/src/pages/Configure.jsx'), /api\.createEnquiry/);
  const requests = read('client/src/pages/seller/Requests.jsx');
  assert.match(requests, /api\.allEnquiries/);
  assert.match(requests, /Entry/);
  const routes = read('server/src/routes/index.js');
  assert.match(routes, /router\.get\('\/enquiries', \.\.\.staff, enquiries\.list\)/);
  assert.match(routes, /router\.patch\('\/enquiries\/:id\/quote', \.\.\.staff/);
  assert.match(routes, /router\.patch\('\/enquiries\/:id\/reject', \.\.\.staff/);
});

test('creating a customization order notifies seller and admin dashboards', () => {
  const c = read('server/src/controllers/enquiryController.js');
  const create = c.slice(c.indexOf('export const create'), c.indexOf('// A buyer owns'));
  assert.match(create, /notify\(\{ role: 'seller'/);
  assert.match(create, /notify\(\{ role: 'admin'/);
});

test('approve, reject and buyer cancellation notify the buyer and keep history', () => {
  const c = read('server/src/controllers/enquiryController.js');
  for (const name of ['sendQuote', 'reject', 'cancel', 'updateStatus']) {
    const body = c.slice(c.indexOf('export const ' + name));
    assert.match(body.slice(0, body.indexOf('\n});')), /move\(e,/, name);
  }
  assert.match(c, /tellBuyer\(e, `\$\{e\.reference\} approved`/);
  assert.match(c, /tellBuyer\(e, `\$\{e\.reference\} rejected`/);
  assert.match(c, /Production has started/);
});

test('buyer sees custom order slips in My orders and can cancel before production', () => {
  const my = read('client/src/pages/MyOrders.jsx');
  assert.match(my, /api\.myEnquiries/);
  assert.match(my, /orders\/custom\//);
  assert.match(my, /api\.cancelEnquiry/);
  assert.match(read('client/src/App.jsx'), /orders\/custom\/:id/);
});

test('guest standard orders can be cancelled from the browser that placed them', () => {
  assert.match(read('server/src/routes/index.js'), /\/orders\/:id\/guest-cancel/);
  assert.match(read('client/src/pages/MyOrders.jsx'), /api\.guestCancel/);
});

test('enquiry controller imports every crypto helper it uses (approve returned a server error)', () => {
  const c = read('server/src/controllers/enquiryController.js');
  assert.match(c, /import \{[^}]*randomBytes[^}]*\} from 'node:crypto'/);
});

test('a guest cancelling a Pending order raises a request the seller can decide', () => {
  const c = read('server/src/controllers/orderController.js');
  assert.match(c, /'Cancellation requested' : cancelStatus\(found\.status\)/);
});
