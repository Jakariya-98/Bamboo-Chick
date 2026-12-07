import Challenge from '../models/Challenge.js';
import User from '../models/User.js';
import { secondsFor, codeFor, matchesCode } from '../utils/otp.js';
import { sendMail } from '../utils/mail.js';
import { ApiError } from '../utils/http.js';
import { passwordValid } from '../../../shared/rules.mjs';

const limits = { admin: 1, seller: 3 };
function descriptor(c) {
  return { id: c.id, expires: c.expires, resendsLeft: 5 - c.generation };
}

/**
 * Emails the current code to the address entered on the form.
 * Returns true only when the mail provider accepted the message.
 * Password recovery never reveals whether an account exists: when no
 * matching account is found, nothing is sent and the request still succeeds.
 */
async function deliverCode(c) {
  if (
    c.purpose === 'reset' &&
    !(await User.exists({ email: c.email, role: c.role }))
  )
    return true;
  const code = codeFor(c, process.env.JWT_SECRET);
  const ttl = secondsFor(c.purpose);
  const action =
    c.purpose === 'register'
      ? 'create your staff account'
      : 'reset your password';
  return sendMail(
    c.email,
    'Bamboo Chick staff verification code',
    `Your Bamboo Chick ${c.role} verification code is ${code}.\n\n` +
      `Use it to ${action}. It expires in ${ttl} seconds.\n\n` +
      `If you did not request this, you can ignore this email.`,
  );
}
export async function availability(req, res) {
  const [admin, seller] = await Promise.all(
    Object.keys(limits).map((role) => User.countDocuments({ role })),
  );
  res.json({
    admin: Math.max(0, 1 - admin),
    seller: Math.max(0, 3 - seller),
    empty: admin + seller === 0,
  });
}
export async function start(req, res) {
  const { role, purpose } = req.body;
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase();
  if (
    !Object.hasOwn(limits, role) ||
    !['register', 'reset'].includes(purpose) ||
    email.length > 254 ||
    !/^\S+@\S+\.\S+$/.test(email)
  )
    throw new ApiError(400, 'Choose a staff role and enter a valid email.');
  if (
    purpose === 'register' &&
    (await User.countDocuments({ role })) >= limits[role]
  )
    throw new ApiError(409, 'All accounts for this role have been created.');
  const c = await Challenge.create({
    email,
    role,
    purpose,
    expires: Date.now() + 1000 * secondsFor(purpose),
    discardAt: Date.now() + 3600000,
  });
  if (!(await deliverCode(c))) {
    await Challenge.deleteOne({ _id: c._id });
    throw new ApiError(
      502,
      'We could not send the verification email. Check the address and try again.',
    );
  }
  res.json(descriptor(c));
}
export async function resend(req, res) {
  const c = await Challenge.findOne({
    _id: req.params.id,
    discardAt: { $gt: new Date() }, failures:{$lt:5},
  });
  if (!c || c.generation >= 5)
    throw new ApiError(409, 'Restart the verification process.');
  const next = await Challenge.findOneAndUpdate(
    { _id: c.id, generation: c.generation, failures:{$lt:5} },
    {
      $inc: { generation: 1 },
      $set: { failures: 0, expires: Date.now() + 1000 * secondsFor(c.purpose) },
    },
    { returnDocument: 'after' },
  );
  if (!next) throw new ApiError(409, 'Challenge changed. Try again.');
  if (!(await deliverCode(next))) {
    await Challenge.deleteOne({ _id: next._id });
    throw new ApiError(
      502,
      'We could not send the verification email. Restart verification.',
    );
  }
  res.json(descriptor(next));
}
export async function finish(req, res) {
  const { code, password, name } = req.body;
  const active={_id:req.params.id,expires:{$gt:new Date()},failures:{$lt:5}};
  const c=await Challenge.findOne(active);
  if(!c)throw new ApiError(400,'Verification expired or exhausted. Restart verification.');
  if(!matchesCode(code,codeFor(c,process.env.JWT_SECRET))){
    const after=await Challenge.findOneAndUpdate({...active,generation:c.generation},{$inc:{failures:1}},{returnDocument:'after'});
    throw new ApiError(400,after?.failures===5?'Five incorrect codes. Restart verification.':'Incorrect code.');
  }
  if (!passwordValid(c.role, password))
    throw new ApiError(400, 'Password does not meet the selected role policy.');
  if (
    c.purpose === 'register' &&
    (typeof name !== 'string' || !name.trim() || name.length > 100)
  )
    throw new ApiError(400, 'Enter your full name.');
  if (
    !(await Challenge.findOneAndDelete({
      _id: c.id,
      generation: c.generation, failures:{$lt:5},
      expires: { $gt: new Date() },
    }))
  )
    throw new ApiError(409, 'Code was used or replaced.');
  if (c.purpose === 'reset') {
    const user = await User.findOne({ email: c.email, role: c.role });
    if (!user) throw new ApiError(400, 'Unable to reset this account.');
    user.password = password;
    user.failures = 0;
    user.lockedUntil = null;
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    await user.save();
  } else {
    // A unique slot bounds concurrent registrations even when two codes verify at once.
    const existing = await User.find({ role: c.role })
      .select('staffSlot')
      .lean();
    const slots = new Set(
      existing.map((u) => u.staffSlot).filter(Number.isInteger),
    );
    let legacy = existing.length - slots.size;
    for (let slot = 0; slot < limits[c.role]; slot++) {
      if (slots.has(slot)) continue;
      if (legacy > 0) {
        legacy--;
        continue;
      }
      try {
        await User.create({
          name: name.trim(),
          email: c.email,
          password,
          role: c.role,
          staffSlot: slot,
          staffStatus: 'approved',
        });
        return res.json({ message: 'Account created. Sign in to continue.' });
      } catch (err) {
        if (err.code !== 11000) throw err;
        if (err.keyPattern?.email)
          throw new ApiError(409, 'Account already exists.');
      }
    }
    throw new ApiError(409, 'All accounts for this role have been created.');
  }
  res.json({ message: 'Password changed. Sign in to continue.' });
}
