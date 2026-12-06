// Blocks NoSQL-injection: removes any key that starts with "$" or contains "." from
// req.body / req.query / req.params (e.g. {"email": {"$ne": null}} or ?category[$ne]=x).
const clean = v => {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      out[k] = clean(v[k]);
    }
    return out;
  }
  return v;
};
module.exports = (req, res, next) => {
  for (const part of ['body', 'query', 'params']) if (req[part]) req[part] = clean(req[part]);
  next();
};
module.exports.clean = clean;
