'use strict';
/** Seed the database with an admin, sample providers, hours and bookings.
 *  Exposes seed() (force reset) and seedIfEmpty() (safe for auto-seed on boot). */
const bcrypt = require('bcryptjs');
const db = require('./db');

function reset() {
  db.exec(`DELETE FROM payments; DELETE FROM bookings; DELETE FROM special_holidays;
           DELETE FROM working_hours; DELETE FROM portfolio_images; DELETE FROM providers;
           DELETE FROM contact_messages; DELETE FROM users;
           DELETE FROM sqlite_sequence;`);
}

function user(full_name, email, pass, role, phone) {
  const info = db.prepare('INSERT INTO users (full_name,email,password_hash,role,phone) VALUES (?,?,?,?,?)')
    .run(full_name, email, bcrypt.hashSync(pass, 10), role, phone || null);
  return info.lastInsertRowid;
}

function provider(uid, category, business_name, city, price, desc, slot = 30) {
  const info = db.prepare(`INSERT INTO providers (user_id,category,business_name,description,city,address,phone,base_price,slot_minutes)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(uid, category, business_name, desc, city, city + '، خیابان اصلی', '021-1234567', price, slot);
  const pid = info.lastInsertRowid;
  // Sat..Wed open 09:00-17:00, Thu 09:00-13:00, Fri off
  const stmt = db.prepare('INSERT INTO working_hours (provider_id,weekday,start_time,end_time,is_off) VALUES (?,?,?,?,?)');
  for (let wd = 0; wd <= 6; wd++) {
    if (wd === 6) stmt.run(pid, wd, null, null, 1);            // Friday off
    else if (wd === 5) stmt.run(pid, wd, '09:00', '13:00', 0); // Thursday half day
    else stmt.run(pid, wd, '09:00', '17:00', 0);
  }
  return pid;
}

function seed() {
  reset();
  const u1 = user('علی رضایی', 'ali@example.com', 'user123', 'user', '09121111111');
  const u2 = user('سارا محمدی', 'sara@example.com', 'user123', 'user', '09122222222');
  user('مدیر سیستم', 'admin@rezervo.ir', 'admin123', 'admin', '09120000000');

  const pUser1 = user('دکتر احمدی', 'doctor@rezervo.ir', 'prov123', 'provider', '09123333333');
  const pUser2 = user('آرایشگاه مدرن', 'barber@rezervo.ir', 'prov123', 'provider', '09124444444');
  const pUser3 = user('سالن زیبایی رز', 'beauty@rezervo.ir', 'prov123', 'provider', '09125555555');
  const pUser4 = user('تعمیرات فنی پارس', 'tech@rezervo.ir', 'prov123', 'provider', '09126666666');

  const pr1 = provider(pUser1, 'medical', 'مطب دکتر احمدی', 'تهران', 250000, 'متخصص داخلی با ۱۵ سال سابقه، ویزیت حضوری و مشاوره.');
  const pr2 = provider(pUser2, 'barber', 'آرایشگاه مردانه مدرن', 'مشهد', 120000, 'اصلاح مو و ریش، خدمات داماد.', 45);
  provider(pUser3, 'beauty', 'سالن زیبایی رز', 'شیراز', 350000, 'خدمات کامل آرایش و میکاپ عروس.', 60);
  provider(pUser4, 'technician', 'تعمیرات فنی پارس', 'نیشابور', 90000, 'تعمیر لوازم خانگی و تأسیسات.');

  const today = '1403/05/13'; // a Saturday (working day) for a meaningful demo
  const mk = db.prepare(`INSERT INTO bookings (user_id,provider_id,jdate,slot,status,description,price,payment_status,payment_ref)
                         VALUES (?,?,?,?,?,?,?,?,?)`);
  mk.run(u1, pr1, today, '09:00', 'confirmed', 'ویزیت عمومی', 250000, 'paid', 'PAY-SEED01');
  mk.run(u2, pr1, today, '09:30', 'pending', 'مشاوره', 250000, 'unpaid', null);
  mk.run(u1, pr2, today, '10:30', 'cancelled', 'اصلاح مو', 120000, 'refunded', null);
}

/** Seed only if the database has no users yet (safe to call on every boot). */
function seedIfEmpty() {
  const { c } = db.prepare('SELECT COUNT(*) c FROM users').get();
  if (c === 0) { seed(); return true; }
  return false;
}

module.exports = { seed, seedIfEmpty };

// CLI: `npm run seed` -> force reset + seed
if (require.main === module) {
  seed();
  console.log('✅ Seed complete.');
  console.log('   Admin    : admin@rezervo.ir / admin123');
  console.log('   User     : ali@example.com / user123');
  console.log('   Provider : doctor@rezervo.ir / prov123');
}
