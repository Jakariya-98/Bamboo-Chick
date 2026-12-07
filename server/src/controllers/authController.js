import User from '../models/User.js';
import { staffAccounts, staffAccessAllowed } from '../utils/staffAccounts.js';
import { signToken } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/http.js';

// POST /api/auth/login  — seller and admin only
export const login = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;
  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !['seller', 'admin'].includes(role)
  )
    throw new ApiError(400, 'Staff role, email and password are required');

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    '+password',
  );
  if (!user || user.role !== role)
    throw new ApiError(401, 'Wrong email or password');
  if (user.lockedUntil > new Date())
    throw new ApiError(429, 'Wait 120 seconds before trying again.');
  if (!(await user.matchPassword(password))) {
    const next = await User.findOneAndUpdate(
      {
        _id: user._id,
        $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date() } }],
      },
      [
        { $set: { failures: { $add: [{ $ifNull: ['$failures', 0] }, 1] } } },
        {
          $set: {
            lockedUntil: {
              $cond: [
                { $gte: ['$failures', 5] },
                new Date(Date.now() + 120000),
                null,
              ],
            },
            failures: { $cond: [{ $gte: ['$failures', 5] }, 0, '$failures'] },
          },
        },
      ],
      { returnDocument: 'after', updatePipeline: true },
    );
    if (!next || next.lockedUntil > new Date())
      throw new ApiError(429, 'Wait 120 seconds before trying again.');
    throw new ApiError(401, 'Wrong email or password');
  }

  if (!staffAccessAllowed(user))
    throw new ApiError(
      403,
      'Your staff account is awaiting administrator approval.',
    );
  const allowed = await User.updateOne(
    {
      _id: user.id,
      $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date() } }],
    },
    { $set: { failures: 0, lockedUntil: null, lastLoginAt: new Date() } },
  );
  if (!allowed.matchedCount)
    throw new ApiError(429, 'Wait 120 seconds before trying again.');
  res.json({ token: signToken(user), user });
});

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});

const accounts = staffAccounts({ User });

// PATCH /api/auth/staff/:id/decision — active administrator only.
export const decideStaff = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await accounts.decide(req.user, req.params.id, req.body?.decision));
});
