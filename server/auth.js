'use strict';
/**
 * Authentication helpers: JWT issue/verify + role-based middleware.
 * Separate token audiences let the admin panel and the user app use
 * independent login flows (requirement #3).
 */
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me-in-production';
const TOKEN_TTL = '7d';

function signToken(user) {
  return jwt.sign(
    { uid: user.id, role: user.role, name: user.full_name },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  if (req.cookies && req.cookies.token) return req.cookies.token;
  return null;
}

/** Require a valid token. Attaches req.user. */
function authRequired(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'احراز هویت لازم است / Authentication required' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'توکن نامعتبر است / Invalid token' });
  }
}

/** Require one of the given roles. Use AFTER authRequired. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'دسترسی غیرمجاز / Forbidden' });
    }
    next();
  };
}

/** Optional auth: attaches req.user if a valid token exists, never blocks. */
function authOptional(req, res, next) {
  const token = readToken(req);
  if (token) {
    try { req.user = jwt.verify(token, JWT_SECRET); } catch (_) { /* ignore */ }
  }
  next();
}

module.exports = { signToken, authRequired, requireRole, authOptional, JWT_SECRET };
