import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../server/src/app.js';
test('public health and protected staff functions remain reachable through their real router', async () => {
  const http = app.listen(0, '127.0.0.1');
  await new Promise((r) => http.once('listening', r));
  try {
    const url = 'http://127.0.0.1:' + http.address().port + '/api';
    const health = await fetch(url + '/health');
    assert.equal(health.status, 200);
    assert((await health.json()).ok);
    for (const [method, path] of [
      ['GET', '/reports/users'],
      ['PUT', '/about'],
      ['POST', '/orders/verify-receipt'],
      ['POST', '/orders/verified-cancellation'],
      ['GET', '/seller/requests'],
      ['GET', '/enquiries'],
      ['GET', '/enquiries/a/staff'],
      ['PATCH', '/enquiries/a/quote'],
      ['PATCH', '/enquiries/a/reject'],
      ['PATCH', '/enquiries/a/status'],
      ['GET', '/enquiries/rates'],
      ['PUT', '/enquiries/rates'],
      ['PATCH', '/orders/a/courier-outcome'],
      ['PUT', '/settings/images'],
      ['POST', '/products'],
    ]) {
      const response = await fetch(url + path, { method });
      assert.equal(response.status, 401, path);
    }
    const bad = await fetch(url + '/orders/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '[]',
    });
    assert.equal(bad.status, 400);
  } finally {
    await new Promise((r) => http.close(r));
  }
});
