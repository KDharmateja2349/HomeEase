const User = require('../models/User');
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const { fail } = require('../middleware/async');

const CATEGORIES = ['Electrician', 'Plumber', 'AC Technician', 'Home Cleaner', 'Carpenter', 'Painter'];
const str = v => (typeof v === 'string' ? v.trim() : '');

// ---- services & providers ----
exports.listServices = async (req, res) => res.json(await Service.find({}));
exports.addService = async (req, res) => {
  const { name, category, price, duration, description } = req.body || {};
  if (typeof name !== 'string' || !name.trim()) fail(400, 'Service name is required');
  if (!CATEGORIES.includes(category)) fail(400, 'Invalid service category');
  if (!Number.isFinite(Number(price)) || Number(price) < 0) fail(400, 'Price must be a positive number');
  res.status(201).json(await Service.create({ name: name.trim(), category, price: Number(price), duration: String(duration || ''), description: String(description || '') }));
};
exports.deleteService = async (req, res) => { await Service.findByIdAndDelete(req.params.id); res.json({ ok: true }); };
exports.listProviders = async (req, res) => {
  const p = await Provider.find(typeof req.query.category === 'string' && req.query.category ? { category: req.query.category } : {});
  res.json(p.sort((a, b) => b.rating - a.rating));
};
exports.myProvider = async (req, res) => res.json(await Provider.findOne({ user: req.user.id }));

// ---- bookings ----
exports.createBooking = async (req, res) => {
  const { serviceId, address, date, notes, providerId } = req.body || {};
  if (!str(address) || !str(date)) fail(400, 'Address and date are required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str(date))) fail(400, 'Date must be in YYYY-MM-DD format');
  if (str(address).length > 200 || str(notes).length > 300) fail(400, 'Address or notes too long');
  const s = typeof serviceId === 'string' ? await Service.findById(serviceId) : null;
  if (!s) fail(404, 'Service not found');
  let p = null;
  if (providerId) {
    p = typeof providerId === 'string' ? await Provider.findById(providerId) : null;
    if (!p || p.category !== s.category) fail(400, 'Selected provider does not offer this service');
  }
  const b = await Booking.create({ customer: req.user.id, customerName: req.user.name, service: s._id, serviceName: s.name, category: s.category,
    provider: p ? p._id : null, providerName: p ? p.name : '', address: str(address), date: str(date), notes: str(notes), price: s.price, paid: false, status: 'pending' });
  res.status(201).json(b);
};
exports.listBookings = async (req, res) => {
  const { role, id } = req.user;
  let all = await Booking.find(role === 'customer' ? { customer: id } : {});
  if (role === 'provider') {
    const me = await Provider.findOne({ user: id });
    all = all.filter(b => me && (String(b.provider) === String(me._id) || (!b.provider && b.status === 'pending' && b.category === me.category)));
  }
  res.json(all.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)));
};
const STATUSES = ['accepted', 'rejected', 'in-progress', 'completed', 'cancelled'];
exports.updateStatus = async (req, res) => {
  const { status } = req.body || {};
  if (!STATUSES.includes(status)) fail(400, 'Invalid status');
  const b = await Booking.findById(req.params.id);
  if (!b) fail(404, 'Booking not found');
  const { role, id } = req.user;
  if (role === 'customer') {
    if (String(b.customer) !== id || status !== 'cancelled' || b.status !== 'pending') fail(403, 'Customers can only cancel their own pending bookings');
  } else if (role === 'provider') {
    const me = await Provider.findOne({ user: id });
    if (!me) fail(403, 'Provider profile not found');
    const mine = b.provider && String(b.provider) === String(me._id);
    const openJob = !b.provider && b.status === 'pending' && b.category === me.category;
    if (!mine && !openJob) fail(403, 'This booking is not assigned to you');
    const NEXT = { pending: ['accepted', 'rejected'], accepted: ['in-progress'], 'in-progress': ['completed'] };
    if (!(NEXT[b.status] || []).includes(status)) fail(400, `Cannot change a ${b.status} booking to ${status}`);
    if (status === 'accepted' && !b.provider) { b.provider = me._id; b.providerName = me.name; }
  }
  const wasCompleted = b.status === 'completed';
  b.status = status;
  await b.save();
  if (status === 'completed' && !wasCompleted && b.provider) {
    const p = await Provider.findById(b.provider);
    if (p) { p.jobsDone = (p.jobsDone || 0) + 1; await p.save(); }
  }
  res.json(b);
};

// ---- payments (simulated) & reviews ----
exports.pay = async (req, res) => {
  const bid = req.body && req.body.bookingId;
  const b = typeof bid === 'string' ? await Booking.findById(bid) : null;
  if (!b || String(b.customer) !== req.user.id) fail(404, 'Booking not found');
  if (b.paid) fail(400, 'Already paid');
  if (['cancelled', 'rejected'].includes(b.status)) fail(400, 'Cannot pay for a cancelled or rejected booking');
  const pay = await Payment.create({ booking: b._id, customer: req.user.id, amount: b.price, method: str(req.body.method) || 'UPI (demo)', status: 'SUCCESS', txnId: 'TXN' + Date.now() });
  b.paid = true; await b.save();
  res.status(201).json(pay);
};
exports.addReview = async (req, res) => {
  const { bookingId, rating, comment } = req.body || {};
  const b = typeof bookingId === 'string' ? await Booking.findById(bookingId) : null;
  if (!b || String(b.customer) !== req.user.id) fail(404, 'Booking not found');
  if (b.status !== 'completed') fail(400, 'Only completed bookings can be reviewed');
  const stars = Number(rating);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail(400, 'Rating must be a whole number from 1 to 5');
  if (await Review.findOne({ booking: b._id })) fail(409, 'This booking has already been reviewed');
  const r = await Review.create({ booking: b._id, provider: b.provider, customer: req.user.id, customerName: req.user.name, rating: stars, comment: str(comment).slice(0, 500) });
  const p = await Provider.findById(b.provider);
  if (p) {
    const rs = await Review.find({ provider: b.provider });
    p.rating = Math.round(rs.reduce((s, x) => s + x.rating, 0) / rs.length * 10) / 10; p.reviewCount = rs.length;
    await p.save();
  }
  res.status(201).json(r);
};
exports.listReviews = async (req, res) => res.json(await Review.find({}));

// ---- admin ----
exports.stats = async (req, res) => {
  const [users, bookings, payments] = await Promise.all([User.find({}), Booking.find({}), Payment.find({})]);
  res.json({
    customers: users.filter(u => u.role === 'customer').length,
    providers: users.filter(u => u.role === 'provider').length,
    bookings: bookings.length,
    pending: bookings.filter(b => b.status === 'pending').length,
    revenue: payments.reduce((s, p) => s + (p.amount || 0), 0),
  });
};
exports.listUsers = async (req, res) => res.json((await User.find({})).map(u => ({ _id: u._id, name: u.name, email: u.email, role: u.role })));
exports.deleteUser = async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u || u.role === 'admin') fail(400, 'Cannot delete this user');
  await User.deleteOne({ _id: u._id });
  await Provider.deleteOne({ user: u._id });
  res.json({ ok: true });
};
