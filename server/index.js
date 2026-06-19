'use strict';
/** Express application entry point. */
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/services', require('./routes/services'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/payment', require('./routes/payment'));
app.use('/api/providers', require('./routes/providers'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/contact', require('./routes/contact'));

app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

// Static frontend (also serves /uploads/*)
app.use(express.static(path.join(__dirname, '..', 'public')));

// SPA fallback for non-API GET routes
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Multer / generic error handler -> JSON
app.use((err, _req, res, _next) => {
  console.error(err.message);
  const code = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
  res.status(code).json({ error: err.message || 'خطا / Error' });
});

app.listen(PORT, () => {
  // Auto-seed on first boot (handy on hosts with an ephemeral filesystem).
  // Disable by setting AUTO_SEED=false.
  if (process.env.AUTO_SEED !== 'false') {
    try {
      const { seedIfEmpty } = require('./seed');
      if (seedIfEmpty()) console.log('  🌱 Database was empty — seeded sample data.');
    } catch (e) { console.error('  ⚠️ Auto-seed skipped:', e.message); }
  }
  console.log(`\n  ✅ سامانه نوبت‌دهی روی http://localhost:${PORT} اجرا شد`);
  console.log(`  ✅ Appointment system running on http://localhost:${PORT}\n`);
});

module.exports = app;
