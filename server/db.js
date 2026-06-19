'use strict';
/**
 * Database layer — SQLite via better-sqlite3.
 * Defines the full relational schema and exposes a singleton connection.
 */
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'app.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');     // better concurrency
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');    // wait on locks instead of failing instantly

/* ------------------------------------------------------------------ */
/*  SCHEMA                                                            */
/* ------------------------------------------------------------------ */
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name     TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'user'
                CHECK (role IN ('user','provider','admin')),
  phone         TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- A provider (مسئول صنف) owns ONE service business profile.
CREATE TABLE IF NOT EXISTS providers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  category      TEXT    NOT NULL
                CHECK (category IN ('medical','barber','beauty','technician')),
  business_name TEXT    NOT NULL,
  description   TEXT,
  city          TEXT    NOT NULL,
  address       TEXT,
  phone         TEXT,
  base_price    INTEGER NOT NULL DEFAULT 0,   -- in Toman
  cover_image   TEXT,
  slot_minutes  INTEGER NOT NULL DEFAULT 30,  -- length of each appointment slot
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_providers_city     ON providers(city);
CREATE INDEX IF NOT EXISTS idx_providers_category ON providers(category);

-- Portfolio images shown on the provider public profile.
CREATE TABLE IF NOT EXISTS portfolio_images (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  image_path  TEXT    NOT NULL,
  caption     TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Weekly working hours. weekday: 0=Saturday ... 6=Friday (Persian week).
CREATE TABLE IF NOT EXISTS working_hours (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  weekday     INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time  TEXT,            -- "09:00"
  end_time    TEXT,            -- "17:00"
  is_off      INTEGER NOT NULL DEFAULT 0,
  UNIQUE (provider_id, weekday)
);

-- Specific holiday dates (stored as Jalali yyyy/mm/dd).
CREATE TABLE IF NOT EXISTS special_holidays (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  jdate       TEXT    NOT NULL,   -- "1403/01/13"
  reason      TEXT,
  UNIQUE (provider_id, jdate)
);

-- Bookings. The UNIQUE constraint is the core race-condition guard.
CREATE TABLE IF NOT EXISTS bookings (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id    INTEGER NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  jdate          TEXT    NOT NULL,             -- "1403/05/12"
  slot           TEXT    NOT NULL,             -- "09:30"
  status         TEXT    NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','confirmed','cancelled')),
  description    TEXT,
  price          INTEGER NOT NULL DEFAULT 0,
  payment_status TEXT    NOT NULL DEFAULT 'unpaid'
                 CHECK (payment_status IN ('unpaid','paid','refunded')),
  payment_ref    TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (provider_id, jdate, slot)            -- prevents double-booking
);
CREATE INDEX IF NOT EXISTS idx_bookings_user     ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_provider ON bookings(provider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status   ON bookings(status);

-- Payment ledger for the simulated gateway.
CREATE TABLE IF NOT EXISTS payments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  amount     INTEGER NOT NULL,
  status     TEXT    NOT NULL CHECK (status IN ('success','failed')),
  ref_id     TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Contact form submissions.
CREATE TABLE IF NOT EXISTS contact_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  subject    TEXT,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

module.exports = db;
