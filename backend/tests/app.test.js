for (const m of ['User', 'Provider', 'Service', 'Booking', 'Payment', 'Review']) jest.mock(`../models/${m}`, () => require('./fakeModel')());
const request = require('supertest');
const app = require('../app');
const Service = require('../models/Service');
const Provider = require('../models/Provider');

describe('HomeEase API', () => {
  test('health endpoint returns status, database and timestamp', async () => {
    const res = await request(app).get('/api/health');
    expect(['UP', 'DEGRADED']).toContain(res.body.status);
    expect(res.body.database).toBe('disconnected'); // no DB in unit tests
    expect(res.body.timestamp).toBeDefined();
  });

  test('info endpoint exposes build metadata from env', async () => {
    process.env.BUILD_NUMBER = '42'; process.env.GIT_COMMIT = 'abc123';
    const res = await request(app).get('/api/info');
    expect(res.body.buildNumber).toBe('42');
    expect(res.body.gitCommit).toBe('abc123');
  });

  test('register then login', async () => {
    const reg = await request(app).post('/api/auth/register').send({ name: 'Test', email: 'T@x.com', password: 'pw123456' });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeDefined();
    const ok = await request(app).post('/api/auth/login').send({ email: 't@x.com', password: 'pw123456' });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/auth/login').send({ email: 't@x.com', password: 'wrong' });
    expect(bad.status).toBe(401);
  });

  test('service listing', async () => {
    await Service.create({ name: 'Tap Repair', category: 'Plumber', price: 349 });
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });

  test('booking creation needs login and returns a pending booking', async () => {
    const s = (await Service.find({}))[0];
    const noAuth = await request(app).post('/api/bookings').send({ serviceId: s._id });
    expect(noAuth.status).toBe(401);
    const login = await request(app).post('/api/auth/login').send({ email: 't@x.com', password: 'pw123456' });
    const res = await request(app).post('/api/bookings').set('Authorization', 'Bearer ' + login.body.token)
      .send({ serviceId: s._id, address: 'Vizag', date: '2026-12-01' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.serviceName).toBe('Tap Repair');
  });

  test('AI endpoint classifies a complaint and recommends providers', async () => {
    await Provider.create({ name: 'Ravi', category: 'AC Technician', rating: 4.8 });
    const res = await request(app).post('/api/ai/analyze').send({ text: 'My AC is not cooling' });
    expect(res.body.category).toBe('AC Technician');
    expect(res.body.providers.length).toBe(1);
  });
});

describe('HomeEase API - security and validation', () => {
  const token = async (email, password) => (await request(app).post('/api/auth/login').send({ email, password })).body.token;
  const bearer = t => ({ Authorization: 'Bearer ' + t });

  test('NoSQL injection in login is rejected', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  test('cannot self-register as admin or with an unknown role', async () => {
    const a = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@x.com', password: 'secret123', role: 'admin' });
    expect(a.status).toBe(403);
    const b = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@x.com', password: 'secret123', role: 'superuser' });
    expect(b.status).toBe(400);
  });

  test('weak password and bad email are rejected', async () => {
    const a = await request(app).post('/api/auth/register').send({ name: 'Bob', email: 'bob@x.com', password: '123' });
    expect(a.status).toBe(400);
    const b = await request(app).post('/api/auth/register').send({ name: 'Bob', email: 'not-an-email', password: 'secret123' });
    expect(b.status).toBe(400);
  });

  test('unknown API route returns JSON 404 and malformed JSON returns 400', async () => {
    const a = await request(app).get('/api/does-not-exist');
    expect(a.status).toBe(404);
    expect(a.body.message).toBe('Not found');
    const b = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
    expect(b.status).toBe(400);
  });

  test('admin routes need an admin token', async () => {
    const t = await token('t@x.com', 'pw123456');
    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
    expect((await request(app).get('/api/admin/stats').set(bearer(t))).status).toBe(403);
  });

  test('booking without address/date is rejected', async () => {
    const t = await token('t@x.com', 'pw123456');
    const s = (await Service.find({}))[0];
    const res = await request(app).post('/api/bookings').set(bearer(t)).send({ serviceId: s._id });
    expect(res.status).toBe(400);
  });

  test('a provider cannot accept a job of another category', async () => {
    const customer = await token('t@x.com', 'pw123456');
    const list = await request(app).get('/api/bookings').set(bearer(customer));
    const id = list.body[0]._id;
    const pro = await request(app).post('/api/auth/register').send({ name: 'Pro', email: 'pro@x.com', password: 'secret123', role: 'provider', category: 'Electrician' });
    expect(pro.status).toBe(201);
    const res = await request(app).patch(`/api/bookings/${id}/status`).set(bearer(pro.body.token)).send({ status: 'accepted' });
    expect(res.status).toBe(403);
  });

  test('customer can only cancel; cancelled bookings cannot be paid', async () => {
    const customer = await token('t@x.com', 'pw123456');
    const id = (await request(app).get('/api/bookings').set(bearer(customer))).body[0]._id;
    const bad = await request(app).patch(`/api/bookings/${id}/status`).set(bearer(customer)).send({ status: 'completed' });
    expect(bad.status).toBe(403);
    const ok = await request(app).patch(`/api/bookings/${id}/status`).set(bearer(customer)).send({ status: 'cancelled' });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('cancelled');
    const pay = await request(app).post('/api/payments').set(bearer(customer)).send({ bookingId: id });
    expect(pay.status).toBe(400);
  });
});
