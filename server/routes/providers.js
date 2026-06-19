'use strict';
/** Provider panel (پنل مسئول صنف) — requirement #12. */
const express = require('express');
const db = require('../db');
const { authRequired, requireRole } = require('../auth');
const { upload } = require('../upload');
const { CATEGORIES, isNonEmpty, isTime, isJDate } = require('../utils');

const router = express.Router();
router.use(authRequired, requireRole('provider', 'admin'));

/** Resolve the provider row for the logged-in user (create stub on first use). */
function getOwnProvider(uid) {
  return db.prepare('SELECT * FROM providers WHERE user_id = ?').get(uid);
}

/* GET /api/providers/me */
router.get('/me', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.json({ provider: null });
  const portfolio = db.prepare('SELECT id, image_path, caption FROM portfolio_images WHERE provider_id=? ORDER BY id DESC').all(p.id);
  const hours = db.prepare('SELECT weekday, start_time, end_time, is_off FROM working_hours WHERE provider_id=? ORDER BY weekday').all(p.id);
  const holidays = db.prepare('SELECT id, jdate, reason FROM special_holidays WHERE provider_id=? ORDER BY jdate').all(p.id);
  res.json({ provider: p, portfolio, working_hours: hours, holidays });
});

/* PUT /api/providers/me  — create or update the service profile */
router.put('/me', (req, res) => {
  const { category, business_name, description, city, address, phone, base_price, slot_minutes } = req.body || {};
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'دسته خدمت نامعتبر / Invalid category' });
  if (!isNonEmpty(business_name)) return res.status(400).json({ error: 'نام کسب‌وکار الزامی / Business name required' });
  if (!isNonEmpty(city)) return res.status(400).json({ error: 'شهر الزامی است / City required' });
  const price = Math.max(0, parseInt(base_price, 10) || 0);
  const slot = [15, 20, 30, 45, 60].includes(parseInt(slot_minutes, 10)) ? parseInt(slot_minutes, 10) : 30;

  const existing = getOwnProvider(req.user.uid);
  if (existing) {
    db.prepare(`UPDATE providers SET category=?, business_name=?, description=?, city=?,
                address=?, phone=?, base_price=?, slot_minutes=? WHERE id=?`)
      .run(category, business_name.trim(), description || null, city.trim(), address || null, phone || null, price, slot, existing.id);
  } else {
    db.prepare(`INSERT INTO providers (user_id, category, business_name, description, city, address, phone, base_price, slot_minutes)
                VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(req.user.uid, category, business_name.trim(), description || null, city.trim(), address || null, phone || null, price, slot);
  }
  res.json({ provider: getOwnProvider(req.user.uid) });
});

/* POST /api/providers/me/cover  — cover image upload */
router.post('/me/cover', upload.single('image'), (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(400).json({ error: 'ابتدا پروفایل را بسازید / Create profile first' });
  if (!req.file) return res.status(400).json({ error: 'فایلی ارسال نشد / No file' });
  const rel = '/uploads/' + req.file.filename;
  db.prepare('UPDATE providers SET cover_image=? WHERE id=?').run(rel, p.id);
  res.json({ cover_image: rel });
});

/* POST /api/providers/me/portfolio  — add a portfolio image */
router.post('/me/portfolio', upload.single('image'), (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(400).json({ error: 'ابتدا پروفایل را بسازید / Create profile first' });
  if (!req.file) return res.status(400).json({ error: 'فایلی ارسال نشد / No file' });
  const rel = '/uploads/' + req.file.filename;
  const info = db.prepare('INSERT INTO portfolio_images (provider_id, image_path, caption) VALUES (?,?,?)')
    .run(p.id, rel, (req.body && req.body.caption) || null);
  res.status(201).json({ id: info.lastInsertRowid, image_path: rel });
});

/* DELETE /api/providers/me/portfolio/:id */
router.delete('/me/portfolio/:id', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(404).json({ error: 'یافت نشد / Not found' });
  db.prepare('DELETE FROM portfolio_images WHERE id=? AND provider_id=?').run(req.params.id, p.id);
  res.json({ ok: true });
});

/* PUT /api/providers/me/hours  — body: { hours: [{weekday,start_time,end_time,is_off}] } */
router.put('/me/hours', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(400).json({ error: 'ابتدا پروفایل را بسازید / Create profile first' });
  const hours = Array.isArray(req.body && req.body.hours) ? req.body.hours : [];
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM working_hours WHERE provider_id=?').run(p.id);
    const stmt = db.prepare('INSERT INTO working_hours (provider_id, weekday, start_time, end_time, is_off) VALUES (?,?,?,?,?)');
    for (const h of hours) {
      const wd = parseInt(h.weekday, 10);
      if (wd < 0 || wd > 6) continue;
      const off = h.is_off ? 1 : 0;
      const st = !off && isTime(h.start_time) ? h.start_time : null;
      const en = !off && isTime(h.end_time) ? h.end_time : null;
      stmt.run(p.id, wd, st, en, off);
    }
  });
  tx();
  res.json({ working_hours: db.prepare('SELECT weekday,start_time,end_time,is_off FROM working_hours WHERE provider_id=? ORDER BY weekday').all(p.id) });
});

/* POST /api/providers/me/holidays  body: { jdate, reason } */
router.post('/me/holidays', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(400).json({ error: 'ابتدا پروفایل را بسازید / Create profile first' });
  const { jdate, reason } = req.body || {};
  if (!isJDate(jdate)) return res.status(400).json({ error: 'تاریخ نامعتبر / Invalid date' });
  try {
    const info = db.prepare('INSERT INTO special_holidays (provider_id, jdate, reason) VALUES (?,?,?)')
      .run(p.id, jdate, reason || null);
    res.status(201).json({ id: info.lastInsertRowid, jdate, reason: reason || null });
  } catch (e) {
    res.status(409).json({ error: 'این تاریخ قبلاً ثبت شده / Already added' });
  }
});

/* DELETE /api/providers/me/holidays/:id */
router.delete('/me/holidays/:id', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(404).json({ error: 'یافت نشد / Not found' });
  db.prepare('DELETE FROM special_holidays WHERE id=? AND provider_id=?').run(req.params.id, p.id);
  res.json({ ok: true });
});

/* GET /api/providers/me/bookings  — incoming bookings for this provider */
router.get('/me/bookings', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.json({ bookings: [] });
  const status = req.query.status;
  let sql = `SELECT b.*, u.full_name AS customer_name, u.phone AS customer_phone
             FROM bookings b JOIN users u ON u.id = b.user_id WHERE b.provider_id = ?`;
  const args = [p.id];
  if (['pending', 'confirmed', 'cancelled'].includes(status)) { sql += ' AND b.status = ?'; args.push(status); }
  sql += ' ORDER BY b.jdate DESC, b.slot DESC';
  res.json({ bookings: db.prepare(sql).all(...args) });
});

/* POST /api/providers/me/bookings/:id/status  body: { status } */
router.post('/me/bookings/:id/status', (req, res) => {
  const p = getOwnProvider(req.user.uid);
  if (!p) return res.status(404).json({ error: 'یافت نشد / Not found' });
  const { status } = req.body || {};
  if (!['confirmed', 'cancelled', 'pending'].includes(status))
    return res.status(400).json({ error: 'وضعیت نامعتبر / Invalid status' });
  const b = db.prepare('SELECT * FROM bookings WHERE id=? AND provider_id=?').get(req.params.id, p.id);
  if (!b) return res.status(404).json({ error: 'رزرو یافت نشد / Not found' });
  db.prepare('UPDATE bookings SET status=? WHERE id=?').run(status, b.id);
  res.json({ ok: true });
});

module.exports = router;
