import '../src/config/env.js';
import mongoose from 'mongoose';
import Challenge from '../src/models/Challenge.js';
import { codeFor } from '../src/utils/otp.js';

try {
  const id = process.argv[2];
  if (!/^[a-f\d]{24}$/i.test(id)) throw Error('Provide a valid challenge ID.');
  await mongoose.connect(process.env.MONGO_URI);
  const c = await Challenge.findOne({
    _id: id,
    expires: { $gt: new Date() },
    failures: { $lt: 5 },
  });
  if (!c) throw Error('Expired or unavailable. Request another code.');
  console.log(c.purpose, c.role, c.email, codeFor(c, process.env.JWT_SECRET));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
