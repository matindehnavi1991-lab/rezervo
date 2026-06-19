'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { signToken, authRequired } = require('../auth');
const { isEmail, isNonEmpty } = require('../utils');

const router = express.Router();

/* POST /api/auth/register  — public registration (role: user or provider) */
router.post('/register', (req, res) => {
  const { full_name, email, password, phone, role } = req.body || {};
  if (!isNonEmpty(full_name)) return res.status(400).json({ error: 'نام الزامی است / Name required' });
  if (!isEmail(email)) return res.status(400).json({ error: 'ایمیل نامعتبر / Invalid email' });
  if (!isNonEmpty(password) || password.length < 6)
    return res.status(400).json({ error: 'رمز عبور حداقل ۶ کاراکتر / Password min 6 chars' });

  // Public sign-up may only create 'user' or 'provider'. Admins are seeded.
  const safeRole = role === 'provider' ? 'provider' : 'user';

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (exists) return res.status(409).json({ error: 'این ایمیل قبلاً ثبت شده / Email already registered' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare(
    'INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?,?,?,?,?)'
  ).run(full_name.trim(), email.toLowerCase(), hash, safeRole, phone || null);

  const user = db.prepare('SELECT id, full_name, email, role, phone FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = signToken(user);
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax' });
  res.status(201).json({ token, user });
});

/* POST /api/auth/login  — shared endpoint; "scope" enforces panel separation */
router.post('/login', (req, res) => {
  const { email, password, scope } = req.body || {};
  if (!isEmail(email) || !isNonEmpty(password))
    return res.status(400).json({ error: 'ایمیل و رمز عبور الزامی است / Email & password required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: 'ایمیل یا رمز عبور اشتباه است / Wrong credentials' });

  // Admin panel login (scope === 'admin') is restricted to admins only.
  if (scope === 'admin' && user.role !== 'admin')
    return res.status(403).json({ error: 'دسترسی به پنل مدیریت ندارید / Not an admin' });

  const safe = { id: user.id, full_name: user.full_name, email: user.email, role: user.role, phone: user.phone };
  const token = signToken(safe);
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax' });
  res.json({ token, user: safe });
});

/* POST /api/auth/logout */
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

/* GET /api/auth/me  — current session */
router.get('/me', authRequired, (req, res) => {
  const user = db.prepare('SELECT id, full_name, email, role, phone FROM users WHERE id = ?').get(req.user.uid);
  if (!user) return res.status(404).json({ error: 'کاربر یافت نشد / User not found' });
  let provider = null;
  if (user.role === 'provider') {
    provider = db.prepare('SELECT id FROM providers WHERE user_id = ?').get(user.id) || null;
  }
  res.json({ user, providerId: provider ? provider.id : null });
});

module.exports = router;
