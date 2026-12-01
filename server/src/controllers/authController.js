import User from '../models/User.js';
import { createToken } from '../utils/token.js';

function authPayload(user) {
  return { user: user.toJSON(), token: createToken(user._id) };
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required.' });
    if (String(name).trim().length < 2) return res.status(400).json({ message: 'Name must contain at least 2 characters.' });
    if (!/^\S+@\S+\.\S+$/.test(String(email))) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });

    const exists = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (exists) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({ name: String(name).trim(), email, password });
    res.status(201).json(authPayload(user));
  } catch (error) { next(error); }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    res.json(authPayload(user));
  } catch (error) { next(error); }
}

export async function getMe(req, res) {
  res.json({ user: req.user.toJSON() });
}
