import User from '../models/User.js';

export async function searchUsers(req, res, next) {
  try {
    const query = String(req.query.q || '').trim();
    if (query.length < 2) return res.json({ users: [] });
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ name: regex }, { email: regex }],
    }).select('name email avatar about isOnline lastSeen').limit(12);
    res.json({ users });
  } catch (error) { next(error); }
}

export async function updateProfile(req, res, next) {
  try {
    const body = req.body || {};
    const name = body.name == null ? req.user.name : String(body.name).trim();
    const about = body.about == null ? req.user.about : String(body.about).trim();
    if (name.length < 2 || name.length > 40) return res.status(400).json({ message: 'Name must be between 2 and 40 characters.' });
    if (about.length > 120) return res.status(400).json({ message: 'About must be 120 characters or fewer.' });
    req.user.name = name;
    req.user.about = about;
    await req.user.save();
    res.json({ user: req.user.toJSON() });
  } catch (error) { next(error); }
}
