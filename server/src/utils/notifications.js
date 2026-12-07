import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { previousMonth } from '../../../shared/reportMonths.mjs';
export { previousMonth }; 

// Do not return a failed order/product response after the primary write succeeded.
export async function notify({ role, recipient, eventKey, title, message, link = '' }) {
  try {
    if (!recipient && !['buyer', 'seller', 'admin'].includes(role)) return;
    const filter = ['seller', 'admin'].includes(role) ? { role, $or: [{ staffStatus: 'approved' }, { staffStatus: null }] } : { role };
    const users = recipient ? [{ _id: recipient }] : await User.find(filter).select('_id').lean();
    if (!users.length) return;
    const now = new Date();
    await Notification.bulkWrite(users.map(({ _id }) => ({ updateOne: {
      filter: { recipient: _id, eventKey },
      update: { $setOnInsert: { recipient: _id, eventKey, title, message, link, readAt: null, createdAt: now, updatedAt: now } },
      upsert: true,
      timestamps: false
    } })), { ordered: false });
  } catch (err) {
    console.error('Notification write failed:', err.message);
  }
}

export async function monthlyReportNotice(recipient, now = new Date()) {
  const month = previousMonth(now);
  await notify({ role: 'admin', recipient, eventKey: `monthly:${month}`, title: 'Monthly report',
    message: `Sales report for ${month} is available.`, link: `/admin/report?month=${month}` });
}
