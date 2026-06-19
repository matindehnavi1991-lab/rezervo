'use strict';
/**
 * Simulated payment gateway (requirement #1).
 * Mimics a real redirect-based PSP: the client "pays" the booking, the
 * gateway returns success/failure, and on success the booking becomes
 * paid + the provider can confirm it.
 */
const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { authRequired } = require('../auth');

const router = express.Router();

/* POST /api/payment/:bookingId/pay  body: { outcome?: 'success'|'fail' } */
router.post('/:bookingId/pay', authRequired, (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.bookingId);
  if (!booking) return res.status(404).json({ error: 'رزرو یافت نشد / Booking not found' });
  if (booking.user_id !== req.user.uid)
    return res.status(403).json({ error: 'دسترسی غیرمجاز / Forbidden' });
  if (booking.payment_status === 'paid')
    return res.status(409).json({ error: 'این رزرو قبلاً پرداخت شده / Already paid' });

  // In sandbox mode the caller may force an outcome; default to success.
  const outcome = (req.body && req.body.outcome) === 'fail' ? 'failed' : 'success';
  const refId = 'PAY-' + crypto.randomBytes(6).toString('hex').toUpperCase();

  const tx = db.transaction(() => {
    db.prepare('INSERT INTO payments (booking_id, amount, status, ref_id) VALUES (?,?,?,?)')
      .run(booking.id, booking.price, outcome, refId);
    if (outcome === 'success') {
      db.prepare("UPDATE bookings SET payment_status='paid', payment_ref=? WHERE id=?")
        .run(refId, booking.id);
    }
  });
  tx();

  if (outcome === 'failed')
    return res.status(402).json({ error: 'پرداخت ناموفق بود / Payment failed', ref_id: refId });

  const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id);
  res.json({ ok: true, ref_id: refId, booking: updated });
});

module.exports = router;
