import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  email: { type: String, required: true },
  role: { type: String, enum: ['seller', 'admin'], required: true },
  purpose: { type: String, enum: ['register', 'reset'], required: true },
  generation: { type: Number, default: 0 },
  failures: { type: Number, default: 0 },
  expires: Date,
  discardAt: { type: Date, expires: 0 },
});
export default mongoose.model('Challenge', schema);
