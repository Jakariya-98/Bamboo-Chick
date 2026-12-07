import test from 'node:test';
import assert from 'node:assert/strict';
import { codeFor, secondsFor, matchesCode } from '../server/src/utils/otp.js';
test('OTP expiry by purpose', () => {
  assert.equal(secondsFor('reset'), 100);
  assert.equal(secondsFor('register'), 200);
});
test('OTP comparison retains leading zeroes and rejects malformed values', () => {
  assert(matchesCode('00001', '00001'));
  for (const invalid of ['00002', '1', 1, null, {}, '００００１'])
    assert.equal(matchesCode(invalid, '00001'), false);
});
test('CLI and server use the same challenge-bound five digits', () => {
  const c = {
    _id: 'test',
    email: 'staff@example.test',
    role: 'seller',
    purpose: 'reset',
    generation: 0,
  };
  const first = codeFor(c, 'test key');
  assert.match(first, /^\d{5}$/);
  assert.equal(codeFor(c, 'test key'), first);
  assert.notEqual(codeFor({ ...c, generation: 1 }, 'test key'), first);
});
