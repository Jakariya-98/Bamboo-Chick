import './config/env.js';
import app from './app.js';
import mongoose from 'mongoose';
import Order from './models/Order.js';
import User from './models/User.js';
import Notification from './models/Notification.js';
import { monthlyReportNotice } from './utils/notifications.js';
import { connectDB } from './config/db.js';

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('REPLACE_')) {
  console.error('JWT_SECRET is not set. Set a strong random JWT_SECRET in the root .env first.');
  process.exit(1);
}

connectDB()
  .then(async()=>{
    const topology=await mongoose.connection.db.admin().command({hello:1});
    if(!topology.setName && topology.msg!=='isdbgrid')throw new Error('Use a MongoDB replica set or sharded cluster for order transactions. See START.md.');
  })
  .then(() => Promise.all([User.init(), Notification.init(),Order.init()]))
  .then(() => {
    void monthlyReportNotice();
    setInterval(() => { void monthlyReportNotice(); }, 60 * 60 * 1000).unref();
    app.listen(PORT, () => console.log(`Bamboo Chick API running on http://localhost:${PORT}/api`));
  })
  .catch((err) => {
    if(err.message.includes('See START.md')) console.error(err.message);
    console.error('Could not connect to MongoDB or initialize the API. Check local configuration and database availability.');
    process.exit(1);
  });
