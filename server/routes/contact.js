'use strict';
const express = require('express');
const db = require('../db');
const { isEmail, isNonEmpty } = require('../utils');

const router = express.Router();

/* POST /api/contact — public contact form (requirement #6) */
router.post('/', (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!isNonEmpty(name)) return res.status(400).json({ error: 'نام الزامی است / Name required' });
  if (!isEmail(email)) return res.status(400).json({ error: 'ایمیل نامعتبر / Invalid email' });
  if (!isNonEmpty(message)) return res.status(400).json({ error: 'متن پیام الزامی است / Message required' });
  db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?,?,?,?)')
    .run(name.trim(), email.toLowerCase(), subject || null, message.trim());
  res.status(201).json({ ok: true });
});

module.exports = router;
