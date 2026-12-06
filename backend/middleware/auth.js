const jwt = require('jsonwebtoken');
const DEV_SECRET = 'dev-only-secret';
let warned = false;
const secret = () => {
  const s = process.env.JWT_SECRET;
  if (s) return s;
  if (!warned && process.env.NODE_ENV !== 'test') { warned = true; console.warn('WARNING: JWT_SECRET is not set - using an insecure development secret. Set JWT_SECRET in production.'); }
  return DEV_SECRET;
};
exports.sign = u => jwt.sign({ id: String(u._id), role: u.role, name: u.name }, secret(), { expiresIn: '1d', algorithm: 'HS256' });
exports.auth = (...roles) => (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    req.user = jwt.verify(token, secret(), { algorithms: ['HS256'] });
  } catch { return res.status(401).json({ message: 'Login required' }); }
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ message: 'Forbidden' });
  next();
};
