'use strict';
const express = require('express');
const db = require('../db');
const { authRequired } = require('../auth');
const { jdateInRange, isTime, isNonEmpty } = require('../utils');

const router = express.Router();

/**
 * POST /api/bookings  — create a booking (requirement #10).
 * Race-condition handling (requirement: manage concurrent bookings):
 *   - better-sqlite3 runs synchronously; we wrap the insert in a transaction.
 *   - the UNIQUE(provider_id, jdate, slot) constraint guarantees that two
 *     simultaneous requests for the same slot cannot both succeed; the loser
 *     hits SQLITE_CONSTRAINT_UNIQUE and gets a clean 409 response.
 */
router.post('/', authRequired, (req, res) => {
  const { provider_id, jdate, slot, description } = req.body || {};
  if (!provider_id) return res.status(400).json({ error: 'خدمت انتخاب نشده / Service not selected' });
  if (!jdateInRange(jdate)) return res.status(400).json({ error: 'تاریخ نامعتبر / Invalid date' });
  if (!isTime(slot)) return res.status(400).json({ error: 'زمان نامعتبر / Invalid time slot' });

  const provider = db.prepare('SELECT id, base_price FROM providers WHERE id = ? AND is_active = 1').get(provider_id);
  if (!provider) return res.status(404).json({ error: 'خدمت یافت نشد / Service not found' });

  const createTx = db.transaction(() => {
    // Re-check inside the transaction for a non-cancelled booking on that slot.
    const clash = db.prepare(
      "SELECT id FROM bookings WHERE provider_id=? AND jdate=? AND slot=? AND status!='cancelled'"
    ).get(provider_id, jdate, slot);
    if (clash) { const e = new Error('TAKEN'); e.code = 'TAKEN'; throw e; }

    const info = db.prepare(`INSERT INTO bookings
      (user_id, provider_id, jdate, slot, status, description, price, payment_status)
      VALUES (?,?,?,?,'pending',?,?, 'unpaid')`)
      .run(req.user.uid, provider_id, jdate, slot, description || null, provider.base_price);
    return info.lastInsertRowid;
  });

  try {
    const id = createTx();
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
    res.status(201).json({ booking });
  } catch (e) {
    if (e.code === 'TAKEN' || (e.code && String(e.code).includes('CONSTRAINT')))
      return res.status(409).json({ error: 'این زمان همین الان رزرو شد، زمان دیگری انتخاب کنید / Slot just got taken' });
    console.error(e);
    res.status(500).json({ error: 'خطای سرور / Server error' });
  }
});

/* GET /api/bookings/mine  — current user's booking history (requirement: user history) */
router.get('/mine', authRequired, (req, res) => {
  const rows = db.prepare(`
    SELECT b.*, p.business_name, p.category, p.city
    FROM bookings b JOIN providers p ON p.id = b.provider_id
    WHERE b.user_id = ? ORDER BY b.created_at DESC`).all(req.user.uid);
  res.json({ bookings: rows });
});

/* POST /api/bookings/:id/cancel  — user cancels their own booking */
router.post('/:id/cancel', authRequired, (req, res) => {
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!b) return res.status(404).json({ error: 'رزرو یافت نشد / Not found' });
  if (b.user_id !== req.user.uid && req.user.role !== 'admin')
    return res.status(403).json({ error: 'دسترسی غیرمجاز / Forbidden' });
  db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(b.id);
  res.json({ ok: true });
});

module.exports = router;
