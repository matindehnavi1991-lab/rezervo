'use strict';
/** Admin panel (پنل مدیریت) — requirements #9. */
const express = require('express');
const ExcelJS = require('exceljs');
const db = require('../db');
const { authRequired, requireRole } = require('../auth');

const router = express.Router();
router.use(authRequired, requireRole('admin'));

const STATUS_FA = { pending: 'در انتظار تایید', confirmed: 'تایید شده', cancelled: 'لغو شده' };
const CAT_FA = { medical: 'پزشکی', barber: 'آرایشگاه', beauty: 'سالن زیبایی', technician: 'تعمیرکار' };

/* GET /api/admin/stats — dashboard counters */
router.get('/stats', (_req, res) => {
  const one = (sql) => db.prepare(sql).get().c;
  res.json({
    users: one("SELECT COUNT(*) c FROM users WHERE role='user'"),
    providers: one('SELECT COUNT(*) c FROM providers'),
    bookings: one('SELECT COUNT(*) c FROM bookings'),
    pending: one("SELECT COUNT(*) c FROM bookings WHERE status='pending'"),
    confirmed: one("SELECT COUNT(*) c FROM bookings WHERE status='confirmed'"),
    cancelled: one("SELECT COUNT(*) c FROM bookings WHERE status='cancelled'"),
    revenue: db.prepare("SELECT COALESCE(SUM(price),0) c FROM bookings WHERE payment_status='paid'").get().c,
  });
});

function bookingQuery(status) {
  let sql = `SELECT b.id, b.jdate, b.slot, b.status, b.price, b.payment_status, b.created_at,
                    u.full_name AS customer, u.email AS customer_email,
                    p.business_name, p.category, p.city
             FROM bookings b
             JOIN users u ON u.id = b.user_id
             JOIN providers p ON p.id = b.provider_id`;
  const args = [];
  if (['pending', 'confirmed', 'cancelled'].includes(status)) { sql += ' WHERE b.status = ?'; args.push(status); }
  sql += ' ORDER BY b.created_at DESC';
  return db.prepare(sql).all(...args);
}

/* GET /api/admin/bookings?status= — filter by status (requirement #9) */
router.get('/bookings', (req, res) => {
  res.json({ bookings: bookingQuery(req.query.status) });
});

/* GET /api/admin/bookings/export?status= — Excel export (requirement #9) */
router.get('/bookings/export', async (req, res) => {
  const rows = bookingQuery(req.query.status);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Bookings');
  ws.columns = [
    { header: 'شناسه', key: 'id', width: 8 },
    { header: 'مشتری', key: 'customer', width: 22 },
    { header: 'ایمیل', key: 'customer_email', width: 26 },
    { header: 'کسب‌وکار', key: 'business_name', width: 22 },
    { header: 'دسته', key: 'category', width: 14 },
    { header: 'شهر', key: 'city', width: 12 },
    { header: 'تاریخ', key: 'jdate', width: 14 },
    { header: 'ساعت', key: 'slot', width: 8 },
    { header: 'وضعیت', key: 'status', width: 14 },
    { header: 'مبلغ (تومان)', key: 'price', width: 14 },
    { header: 'پرداخت', key: 'payment_status', width: 12 },
    { header: 'ثبت', key: 'created_at', width: 20 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6D28D9' } };
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  rows.forEach((r) => ws.addRow({
    ...r,
    category: CAT_FA[r.category] || r.category,
    status: STATUS_FA[r.status] || r.status,
    payment_status: r.payment_status === 'paid' ? 'پرداخت‌شده' : 'پرداخت‌نشده',
  }));
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="bookings.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

/* GET /api/admin/users */
router.get('/users', (_req, res) => {
  const users = db.prepare('SELECT id, full_name, email, role, phone, created_at FROM users ORDER BY created_at DESC').all();
  res.json({ users });
});

/* GET /api/admin/providers */
router.get('/providers', (_req, res) => {
  const providers = db.prepare(`SELECT p.*, u.full_name AS owner_name, u.email AS owner_email
                                FROM providers p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC`).all();
  res.json({ providers });
});

/* POST /api/admin/providers/:id/toggle — activate/deactivate */
router.post('/providers/:id/toggle', (req, res) => {
  const p = db.prepare('SELECT * FROM providers WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'یافت نشد / Not found' });
  db.prepare('UPDATE providers SET is_active=? WHERE id=?').run(p.is_active ? 0 : 1, p.id);
  res.json({ ok: true, is_active: p.is_active ? 0 : 1 });
});

/* DELETE /api/admin/users/:id — remove a user (and cascade) */
router.delete('/users/:id', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'یافت نشد / Not found' });
  if (u.role === 'admin') return res.status(400).json({ error: 'حذف ادمین مجاز نیست / Cannot delete admin' });
  db.prepare('DELETE FROM users WHERE id=?').run(u.id);
  res.json({ ok: true });
});

/* POST /api/admin/bookings/:id/status — override any booking status */
router.post('/bookings/:id/status', (req, res) => {
  const { status } = req.body || {};
  if (!['pending', 'confirmed', 'cancelled'].includes(status))
    return res.status(400).json({ error: 'وضعیت نامعتبر / Invalid status' });
  const b = db.prepare('SELECT * FROM bookings WHERE id=?').get(req.params.id);
  if (!b) return res.status(404).json({ error: 'یافت نشد / Not found' });
  db.prepare('UPDATE bookings SET status=? WHERE id=?').run(status, b.id);
  res.json({ ok: true });
});

/* GET /api/admin/messages — contact form inbox */
router.get('/messages', (_req, res) => {
  res.json({ messages: db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all() });
});

module.exports = router;
