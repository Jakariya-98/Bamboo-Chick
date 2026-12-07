import test from 'node:test';
import assert from 'node:assert/strict';
import Challenge from '../server/src/models/Challenge.js';
import User from '../server/src/models/User.js';
import {
  availability,
  start,
  resend,
  finish,
} from '../server/src/controllers/otpController.js';
import { codeFor } from '../server/src/utils/otp.js';
process.env.JWT_SECRET = 'isolated-test-secret';
process.env.RESEND_API_KEY = 'test-resend-key';
process.env.MAIL_FROM = 'staff@example.test';
function mockMail(t, status = 200) {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return new Response('{}', { status });
  });
  return sent;
}
const password = 'Local-Only.Password99';
function fixture(t, overrides = {}) {
  const c = {
    id: 'a'.repeat(24),
    _id: 'a'.repeat(24),
    email: 'staff@example.test',
    purpose: 'register',
    role: 'seller',
    failures: 0,
    generation: 0,
    ...overrides,
  };
  t.mock.method(Challenge, 'findOne', async () => c);
  t.mock.method(Challenge, 'findOneAndDelete', async () => c);
  return c;
}
async function run(fn, body = {}, id = 'a'.repeat(24)) {
  let result;
  await fn(
    { body, params: { id } },
    {
      json(v) {
        result = v;
      },
    },
  );
  return result;
}
const verified = (c) => ({
  code: codeFor(c, process.env.JWT_SECRET),
  name: 'QA',
  password,
});
test('availability counts cap each role and report an empty store accurately', async (t) => {
  t.mock.method(User, 'countDocuments', async ({ role }) =>
    role === 'seller' ? 3 : 1,
  );
  assert.deepEqual(await run(availability), {
    seller: 0,
    admin: 0,
    empty: false,
  });
});
test('issue registration and reset with the intended TTL, emailing the code', async (t) => {
  t.mock.method(User, 'countDocuments', async () => 0);
  t.mock.method(User, 'exists', async () => true);
  const sent = mockMail(t);
  t.mock.method(Challenge, 'create', async (c) => ({
    ...c,
    _id: 'b'.repeat(24),
    id: 'fixture',
    generation: 0,
  }));
  for (const [purpose, ttl] of [
    ['register', 200],
    ['reset', 100],
  ]) {
    const result = await run(start, {
      email: ' QA@example.test ',
      role: 'seller',
      purpose,
    });
    assert.equal(result.resendsLeft, 5);
    assert(Math.abs(result.expires - Date.now() - ttl * 1000) < 1000);
    assert.equal(result.code, undefined);
  }
  assert.equal(sent.length, 2);
  assert.equal(sent[0].body.to[0], 'qa@example.test');
  assert.match(sent[0].body.text, /\b\d{5}\b/);
  assert.match(sent[0].body.text, /expires in 200 seconds/);
  assert.match(sent[1].body.text, /expires in 100 seconds/);
  for (const body of [
    {},
    { role: 'buyer', email: 'a@b.test', purpose: 'register' },
    { role: 'seller', purpose: 'other', email: 'a@b.test' },
    { role: 'admin', purpose: 'register', email: 'bad' },
  ])
    await assert.rejects(run(start, body), (e) => e.status === 400);
});
test('a failed mail delivery returns an error and discards the challenge', async (t) => {
  t.mock.method(User, 'countDocuments', async () => 0);
  mockMail(t, 500);
  let discarded = false;
  t.mock.method(Challenge, 'create', async (c) => ({ ...c, _id: 'c'.repeat(24), generation: 0 }));
  t.mock.method(Challenge, 'deleteOne', async () => {
    discarded = true;
  });
  await assert.rejects(
    run(start, { email: 'qa@example.test', role: 'seller', purpose: 'register' }),
    (e) => e.status === 502,
  );
  assert.equal(discarded, true);
});
test('password recovery for an unknown account sends nothing and looks identical', async (t) => {
  const sent = mockMail(t);
  t.mock.method(User, 'exists', async () => null);
  t.mock.method(Challenge, 'create', async (c) => ({ ...c, _id: 'd'.repeat(24), generation: 0 }));
  const result = await run(start, { email: 'nobody@example.test', role: 'admin', purpose: 'reset' });
  assert.equal(result.resendsLeft, 5);
  assert.equal(sent.length, 0);
});
test('full admin quota refuses a new challenge', async (t) => {
  t.mock.method(User, 'countDocuments', async () => 1);
  await assert.rejects(
    run(start, { role: 'admin', purpose: 'register', email: 'a@b.test' }),
    (e) => e.status === 409,
  );
});
test('resend requires a live generation with attempts left and tolerates a concurrent update', async (t) => {
  const c = fixture(t);
  const sent = mockMail(t);
  let won = true;
  t.mock.method(Challenge, 'findOneAndUpdate', async (filter) => {
    assert.equal(filter.generation, 0);
    assert.equal(filter.failures.$lt, 5);
    return won ? { ...c, generation: 1 } : null;
  });
  assert.equal((await run(resend)).resendsLeft, 4);
  assert.equal(sent.length, 1);
  won = false;
  await assert.rejects(run(resend), (e) => e.status === 409);
  c.generation = 5;
  await assert.rejects(run(resend), (e) => e.status === 409);
});
test('wrong-code attempts stay bound to the selected generation and terminate on five', async (t) => {
  const c = fixture(t);
  t.mock.method(Challenge, 'findOneAndUpdate', async (filter) => {
    assert.equal(filter.generation, c.generation);
    return { ...c, failures: ++c.failures };
  });
  for (let i = 1; i <= 5; i++)
    await assert.rejects(
      run(finish, { code: 'wrong' }),
      i === 5 ? /Restart verification/ : /Incorrect code/,
    );
});
test('missing or expired challenge refused for finish and resend', async (t) => {
  t.mock.method(Challenge, 'findOne', async () => null);
  await assert.rejects(run(finish), (e) => e.status === 400);
  await assert.rejects(run(resend), (e) => e.status === 409);
});
test('verify checks password and name before consuming code, rejects replay', async (t) => {
  const c = fixture(t);
  const body = verified(c);
  await assert.rejects(run(finish, { ...body, password: 'bad' }), /password/i);
  await assert.rejects(run(finish, { ...body, name: '' }), /name/i);
  Challenge.findOneAndDelete.mock.mockImplementation(async () => null);
  await assert.rejects(run(finish, body), (e) => e.status === 409);
});
test('reset updates password, clears lockout and increments session version', async (t) => {
  const c = fixture(t, { purpose: 'reset' }),
    u = {
      failures: 3,
      lockedUntil: new Date(),
      sessionVersion: 4,
      save: async () => {},
    };
  t.mock.method(User, 'findOne', async () => u);
  await run(finish, verified(c));
  assert.equal(u.password, password);
  assert.equal(u.failures, 0);
  assert.equal(u.lockedUntil, null);
  assert.equal(u.sessionVersion, 5);
  User.findOne.mock.mockImplementation(async () => null);
  await assert.rejects(run(finish, verified(c)), (e) => e.status === 400);
});
test('registration accounts for legacy and occupied slots and handles duplicate email', async (t) => {
  const c = fixture(t);
  let rows = [{}, { staffSlot: 1 }];
  t.mock.method(User, 'find', () => ({
    select: () => ({ lean: async () => rows }),
  }));
  t.mock.method(User, 'create', async (data) => {
    assert.equal(data.staffSlot, 2);
    assert.equal(data.staffStatus, 'approved');
  });
  await run(finish, verified(c));
  rows = [{ staffSlot: 0 }, { staffSlot: 1 }, { staffSlot: 2 }];
  await assert.rejects(run(finish, verified(c)), (e) => e.status === 409);
  rows = [];
  User.create.mock.mockImplementation(async () => {
    throw Object.assign(Error(), { code: 11000, keyPattern: { email: 1 } });
  });
  await assert.rejects(run(finish, verified(c)), /already exists/);
  User.create.mock.mockImplementation(async () => {
    throw Object.assign(Error(), { code: 11000, keyPattern: { staffSlot: 1 } });
  });
  await assert.rejects(run(finish, verified(c)), /All accounts/);
  User.create.mock.mockImplementation(async () => {
    throw Error('database offline');
  });
  await assert.rejects(run(finish, verified(c)), /database offline/);
});
