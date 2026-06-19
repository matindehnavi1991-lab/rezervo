/* Jalali (Persian) calendar utilities + a date-picker widget.
   Conversion algorithm by jalaali-js (MIT), inlined to avoid dependencies. */
const Jalali = (() => {
  function div(a, b) { return Math.floor(a / b); }
  function mod(a, b) { return a - Math.floor(a / b) * b; }

  function jalCal(jy) {
    const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
      1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
    let bl = breaks.length, gy = jy + 621, leapJ = -14, jp = breaks[0], jm, jump, leap, n, i;
    for (i = 1; i < bl; i += 1) {
      jm = breaks[i]; jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap, gy, march };
  }
  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
      + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }
  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy, gm, gd };
  }
  function toJalali(gy, gm, gd) {
    const jdn = g2d(gy, gm, gd);
    let jy = gy - 621;
    const r = jalCal(jy);
    const jdn1f = g2d(r.gy, 3, r.march);
    let k = jdn - jdn1f, jm, jd;
    if (k >= 0) {
      if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy, jm, jd }; }
      else k -= 186;
    } else { jy -= 1; k += 179; if (jalCal(jy).leap === 1) k += 1; }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy, jm, jd };
  }
  function toGregorian(jy, jm, jd) {
    const r = jalCal(jy);
    return d2g(g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1);
  }
  function isLeap(jy) { return jalCal(jy).leap === 1; }
  function monthLength(jy, jm) {
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    return isLeap(jy) ? 30 : 29;
  }
  // weekday 0=Sat..6=Fri
  function weekday(jy, jm, jd) {
    const g = toGregorian(jy, jm, jd);
    const js = new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay(); // 0=Sun..6=Sat
    return (js + 1) % 7;
  }
  function today() {
    const n = new Date();
    return toJalali(n.getFullYear(), n.getMonth() + 1, n.getDate());
  }
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (jy, jm, jd) => `${jy}/${pad(jm)}/${pad(jd)}`;

  return { toJalali, toGregorian, isLeap, monthLength, weekday, today, fmt, pad };
})();

/**
 * Render a Jalali month calendar into `container`.
 * opts: { year, month, selected, onSelect(dateStr), minYear=1400, maxYear=1440 }
 * Returns a controller with refresh().
 */
function renderJalaliCalendar(container, opts) {
  const state = {
    year: opts.year, month: opts.month,
    selected: opts.selected || null,
    minYear: opts.minYear || 1400, maxYear: opts.maxYear || 1440,
  };
  const tnow = Jalali.today();

  function draw() {
    const L = I18N[CURRENT_LANG];
    const len = Jalali.monthLength(state.year, state.month);
    const firstWd = Jalali.weekday(state.year, state.month, 1);
    let html = `<div class="cal-head">
      <button class="icon-btn" data-nav="-1">‹</button>
      <div style="font-weight:800">${L.months[state.month - 1]} ${state.year}</div>
      <button class="icon-btn" data-nav="1">›</button>
    </div><div class="cal-grid">`;
    for (let i = 0; i < 7; i++) html += `<div class="dow">${L.dow_short[i]}</div>`;
    for (let i = 0; i < firstWd; i++) html += `<div class="cal-day empty"></div>`;
    for (let d = 1; d <= len; d++) {
      const ds = Jalali.fmt(state.year, state.month, d);
      const isSel = state.selected === ds;
      const isPast = (state.year < tnow.jy) ||
        (state.year === tnow.jy && state.month < tnow.jm) ||
        (state.year === tnow.jy && state.month === tnow.jm && d < tnow.jd);
      html += `<div class="cal-day ${isSel ? 'selected' : ''} ${isPast ? 'disabled' : ''}" data-date="${ds}">${d}</div>`;
    }
    html += `</div>`;
    container.innerHTML = html;

    container.querySelectorAll('[data-nav]').forEach((b) => b.onclick = () => {
      const dir = parseInt(b.dataset.nav, 10);
      state.month += dir;
      if (state.month > 12) { state.month = 1; state.year++; }
      if (state.month < 1) { state.month = 12; state.year--; }
      if (state.year < state.minYear) { state.year = state.minYear; state.month = 1; }
      if (state.year > state.maxYear) { state.year = state.maxYear; state.month = 12; }
      draw();
    });
    container.querySelectorAll('.cal-day[data-date]').forEach((el) => {
      if (el.classList.contains('disabled')) return;
      el.onclick = () => {
        state.selected = el.dataset.date;
        draw();
        opts.onSelect && opts.onSelect(state.selected);
      };
    });
  }
  draw();
  return { refresh: draw, getState: () => state };
}
