'use strict';
const express = require('express');
const db = require('../db');
const { CATEGORIES, generateSlots, jdateInRange } = require('../utils');

const router = express.Router();

/* GET /api/services?city=&category=&q=  — public search (requirement #11) */
router.get('/', (req, res) => {
  const { city, category, q } = req.query;
  let sql = `SELECT p.id, p.business_name, p.category, p.city, p.address,
                    p.description, p.base_price, p.cover_image, p.phone,
                    u.full_name AS owner_name
             FROM providers p JOIN users u ON u.id = p.user_id
             WHERE p.is_active = 1`;
  const args = [];
  if (city)     { sql += ' AND p.city = ?'; args.push(city); }
  if (category && CATEGORIES.includes(category)) { sql += ' AND p.category = ?'; args.push(category); }
  if (q)        { sql += ' AND (p.business_name LIKE ? OR p.description LIKE ?)'; args.push(`%${q}%`, `%${q}%`); }
  sql += ' ORDER BY p.created_at DESC';

  const rows = db.prepare(sql).all(...args);
  res.json({ services: rows });
});

/* GET /api/services/cities  — distinct cities for the search filter */
router.get('/cities', (_req, res) => {
  const rows = db.prepare('SELECT DISTINCT city FROM providers WHERE is_active = 1 ORDER BY city').all();
  res.json({ cities: rows.map((r) => r.city) });
});

/* GET /api/services/:id  — public profile incl. portfolio + working hours */
router.get('/:id', (req, res) => {
  const p = db.prepare(`SELECT p.*, u.full_name AS owner_name
                        FROM providers p JOIN users u ON u.id = p.user_id
                        WHERE p.id = ?`).get(req.params.id);
  if (!p) return res.status(404).json({ error: 'خدمت یافت نشد / Service not found' });

  const portfolio = db.prepare('SELECT id, image_path, caption FROM portfolio_images WHERE provider_id = ? ORDER BY id DESC').all(p.id);
  const hours = db.prepare('SELECT weekday, start_time, end_time, is_off FROM working_hours WHERE provider_id = ? ORDER BY weekday').all(p.id);
  res.json({ service: p, portfolio, working_hours: hours });
});

/**
 * GET /api/services/:id/availability?jdate=1403/05/12
 * Returns every slot for that day with a status:
 *   'empty'  — bookable
 *   'pending' | 'confirmed' | 'cancelled' — already has a booking
 * (requirements #8 & #10: visual slot status)
 */
router.get('/:id/availability', (req, res) => {
  const { jdate } = req.query;
  if (!jdateInRange(jdate))
    return res.status(400).json({ error: 'تاریخ نامعتبر است / Invalid date' });

  const p = db.prepare('SELECT id, slot_minutes FROM providers WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'خدمت یافت نشد / Service not found' });

  // Is the whole day a special holiday?
  const holiday = db.prepare('SELECT reason FROM special_holidays WHERE provider_id = ? AND jdate = ?').get(p.id, jdate);
  if (holiday) return res.json({ closed: true, reason: holiday.reason || 'تعطیل / Holiday', slots: [] });

  // weekday: 0=Saturday..6=Friday — computed from Jalali date on client and passed? We derive here.
  const weekday = jalaliWeekday(jdate);
  const wh = db.prepare('SELECT * FROM working_hours WHERE provider_id = ? AND weekday = ?').get(p.id, weekday);
  if (!wh || wh.is_off || !wh.start_time || !wh.end_time)
    return res.json({ closed: true, reason: 'این روز تعطیل است / Closed this day', slots: [] });

  const all = generateSlots(wh.start_time, wh.end_time, p.slot_minutes);
  const taken = db.prepare(
    "SELECT slot, status FROM bookings WHERE provider_id = ? AND jdate = ? AND status != 'cancelled'"
  ).all(p.id, jdate);
  const takenMap = Object.fromEntries(taken.map((t) => [t.slot, t.status]));

  const slots = all.map((s) => ({ slot: s, status: takenMap[s] ? takenMap[s] : 'empty' }));
  res.json({ closed: false, slots });
});

/* --- Jalali -> weekday (0=Sat..6=Fri), self-contained, no deps --- */
function jalaliToGregorian(jy, jm, jd) {
  let gy = jy <= 979 ? 621 : 1600;
  jy -= jy <= 979 ? 0 : 979;
  let days = 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4)
    + 78 + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const sal_a = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++) gd -= sal_a[gm];
  return [gy, gm, gd];
}
function jalaliWeekday(jdate) {
  const [y, m, d] = jdate.split('/').map(Number);
  const [gy, gm, gd] = jalaliToGregorian(y, m, d);
  const js = new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay(); // 0=Sun..6=Sat
  // Map JS (Sun=0..Sat=6) to Persian (Sat=0..Fri=6)
  return (js + 1) % 7;
}

module.exports = router;
