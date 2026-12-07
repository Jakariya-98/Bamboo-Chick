import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { passwordValid } from '../../../shared/rules.mjs';

export const ROLES = ['buyer', 'seller', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ROLES, default: 'buyer' },
    staffStatus: { type: String, enum: ['pending', 'approved'], default: 'approved' },
    staffSlot: Number,
    failures: {type:Number,default:0},
    lockedUntil: Date,
    lastLoginAt: Date,
    sessionVersion: {type:Number,default:0},
    phone: { type: String, trim: true },
    address: { type: String, trim: true }
  },
  { timestamps: true }
);

userSchema.index({role:1,staffSlot:1},{unique:true,partialFilterExpression:{staffSlot:{$type:'number'}}});
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  if (['seller','admin'].includes(this.role) && !passwordValid(this.role,this.password)) throw new Error('Staff password does not meet role policy');
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  }
});

export default mongoose.model('User', userSchema);
