const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Provider = require('../models/Provider');
const { sign } = require('../middleware/auth');
const { fail } = require('../middleware/async');

const CATEGORIES = ['Electrician', 'Plumber', 'AC Technician', 'Home Cleaner', 'Carpenter', 'Painter'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const safe = u => ({ id: u._id, name: u.name, email: u.email, role: u.role });
const isStr = v => typeof v === 'string';

exports.register = async (req, res) => {
  const { name, email, password, role = 'customer', category } = req.body || {};
  if (![name, email, password].every(isStr) || !name.trim() || !email.trim() || !password) fail(400, 'name, email and password are required');
  if (!EMAIL.test(email.trim())) fail(400, 'Enter a valid email address');
  if (password.length < 6 || password.length > 72) fail(400, 'Password must be 6 to 72 characters');
  if (name.trim().length > 60) fail(400, 'Name is too long');
  if (role === 'admin') fail(403, 'Cannot self-register as admin');
  if (!['customer', 'provider'].includes(role)) fail(400, 'Role must be customer or provider');
  if (role === 'provider' && category !== undefined && !CATEGORIES.includes(category)) fail(400, 'Invalid service category');
  const mail = email.trim().toLowerCase();
  if (await User.findOne({ email: mail })) fail(409, 'Email already registered');
  const u = await User.create({ name: name.trim(), email: mail, password: await bcrypt.hash(password, 10), role });
  if (role === 'provider') await Provider.create({ user: u._id, name: u.name, category: category || 'Electrician', rating: 4, experience: 1, jobsDone: 0, available: true, city: 'Visakhapatnam' });
  res.status(201).json({ token: sign(u), user: safe(u) });
};

exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  if (!isStr(email) || !isStr(password)) fail(400, 'email and password are required');
  const u = await User.findOne({ email: email.trim().toLowerCase() });
  if (!u || !(await bcrypt.compare(password, u.password))) fail(401, 'Invalid email or password');
  res.json({ token: sign(u), user: safe(u) });
};
