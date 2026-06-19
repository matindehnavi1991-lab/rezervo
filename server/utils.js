'use strict';
/** Shared server-side helpers: validation + time-slot generation. */

const CATEGORIES = ['medical', 'barber', 'beauty', 'technician'];

const isEmail = (s) => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isNonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;
const isJDate = (s) => typeof s === 'string' && /^\d{4}\/\d{2}\/\d{2}$/.test(s);
const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Validate a Jalali date string is within the supported 1400–1440 range. */
function jdateInRange(s) {
  if (!isJDate(s)) return false;
  const [y, m, d] = s.split('/').map(Number);
  if (y < 1400 || y > 1440) return false;
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;
  return true;
}

/** Convert "HH:MM" to minutes since midnight. */
function toMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function fromMinutes(min) {
  const h = String(Math.floor(min / 60)).padStart(2, '0');
  const m = String(min % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Generate all slot start-times between start and end given a slot length.
 * e.g. ("09:00","12:00",30) -> ["09:00","09:30",...,"11:30"]
 */
function generateSlots(start, end, slotMinutes) {
  if (!isTime(start) || !isTime(end)) return [];
  const out = [];
  for (let t = toMinutes(start); t + slotMinutes <= toMinutes(end); t += slotMinutes) {
    out.push(fromMinutes(t));
  }
  return out;
}

module.exports = {
  CATEGORIES, isEmail, isNonEmpty, isJDate, isTime,
  jdateInRange, toMinutes, fromMinutes, generateSlots,
};
