import { ApiError } from './http.js';

const roles = ['seller', 'admin'];
// Existing accounts without a staffStatus field remain active after upgrade.
export function staffAccessAllowed(user) {
  return !!user && (!roles.includes(user.role) || user.staffStatus == null || user.staffStatus === 'approved');
}

// Dependency injection permits tests against a database double.
export function staffAccounts({User}) {
  return {
    async decide(actor, id, decision) {
      if (actor?.role !== 'admin' || !staffAccessAllowed(actor)) throw new ApiError(403, 'Only active administrators may approve staff');
      if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) throw new ApiError(400, 'Invalid account ID');
      if (!['approve', 'reject'].includes(decision)) throw new ApiError(400, 'Choose approve or reject');
      const filter = { _id: id, role: { $in: roles }, staffStatus: 'pending' };
      const result = decision === 'approve'
        ? await User.findOneAndUpdate(filter, { $set: { staffStatus: 'approved' } }, { returnDocument: 'after', runValidators: true })
        : await User.findOneAndDelete(filter);
      if (!result) throw new ApiError(404, 'Pending staff request not found');
      return { message: decision === 'approve' ? 'Staff account approved.' : 'Staff request rejected and removed.' };
    }
  };
}
