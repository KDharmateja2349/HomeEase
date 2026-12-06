const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const sanitize = require('./middleware/sanitize');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback, linklocal, uniquelocal'); // Nginx / Docker proxies -> real client IP for rate limiting

// Basic security headers (same idea as the "helmet" package, without an extra dependency)
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  });
  next();
});

// CORS: the browser normally talks to the API through the Vite/Nginx proxy (same origin).
// Set CORS_ORIGIN="http://localhost:5173,https://your-site" to restrict; default allows all (lab/demo).
const origins = (process.env.CORS_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors(origins.length ? { origin: origins } : {}));
app.use(express.json({ limit: '100kb' }));
app.use(sanitize);

// Health check: app status + DB connection + timestamp (used by Docker healthcheck & Jenkins)
app.get('/api/health', (req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({
    status: up ? 'UP' : 'DEGRADED',
    database: up ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// Build Inspector: values are injected by Jenkins -> docker compose -> container env
app.get('/api/info', (req, res) => {
  const e = process.env;
  res.json({
    appName: e.APP_NAME || 'HomeEase',
    version: e.APP_VERSION || require('./package.json').version,
    gitCommit: e.GIT_COMMIT || 'local',
    buildNumber: e.BUILD_NUMBER || 'local',
    environment: e.DEPLOY_ENV || 'development',
    buildTimestamp: e.BUILD_TIMESTAMP || 'n/a',
    serverStatus: 'RUNNING',
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.use('/api', require('./routes'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// Central error handler: turns bad input into 4xx instead of a 500 and hides internals in production
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Server error';
  if (err.type === 'entity.parse.failed') { status = 400; message = 'Invalid JSON body'; }
  else if (err.type === 'entity.too.large') { status = 413; message = 'Request body too large'; }
  else if (err.name === 'CastError') { status = 400; message = 'Invalid id or value'; }
  else if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors || {}).map(e => e.message).join(', ') || 'Validation failed'; }
  else if (err.code === 11000) { status = 409; message = 'Already exists'; }
  if (status >= 500) {
    if (process.env.NODE_ENV !== 'test') console.error(err);
    if (process.env.NODE_ENV === 'production') message = 'Server error';
  }
  res.status(status).json({ message });
});

module.exports = app;
