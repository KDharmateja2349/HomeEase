const mongoose = require('mongoose');
const app = require('./app');
// 127.0.0.1 (not "localhost") avoids the Windows IPv6 "::1 connection refused" problem.
const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/homeease';
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => console.log(`HomeEase API listening on ${PORT}`));

(async () => {
  let connected = false;
  for (let i = 0; i < 30 && !connected; i++) {
    try { await mongoose.connect(URI, { serverSelectionTimeoutMS: 3000 }); connected = true; console.log('MongoDB connected'); }
    catch (e) { console.log(`MongoDB not ready (${e.message}), retrying ${i + 1}/30 ...`); await new Promise(r => setTimeout(r, 2000)); }
  }
  if (!connected) { console.error(`Could not connect to MongoDB at ${URI}. Start MongoDB first (see README) and run again.`); process.exit(1); }
  if (process.env.SEED !== 'false') {
    // With several replicas (Kubernetes) two pods may seed at the same moment; a duplicate-key error is harmless.
    try { await require('./seed').run(); } catch (e) { console.log('Seed skipped:', e.message); }
  }
})();

// Stop cleanly when Docker / Kubernetes / Ctrl+C sends a stop signal
const shutdown = () => server.close(async () => { try { await mongoose.disconnect(); } catch { /* ignore */ } process.exit(0); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
