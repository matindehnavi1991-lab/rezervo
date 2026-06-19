/* Public-facing pages. */

const CATEGORIES = ['medical', 'barber', 'beauty', 'technician'];

/* ---------- Home ---------- */
async function pageHome(view) {
  const cats = CATEGORIES.map((c) => `
    <a href="#/search?category=${c}" class="glass card center" style="text-decoration:none">
      <div style="font-size:2.6rem">${CAT_ICON[c]}</div>
      <div style="font-weight:800;margin-top:8px">${catLabel(c)}</div>
    </a>`).join('');

  const feats = [1, 2, 3].map((i) => `
    <div class="glass card">
      <div class="badge">✦</div>
      <h3 style="margin:10px 0 6px">${t('feat_' + i + '_t')}</h3>
      <p class="muted">${t('feat_' + i + '_d')}</p>
    </div>`).join('');

  view.innerHTML = `
    <section class="glass hero page">
      <h1>${t('hero_title_1')} <span class="grad">${t('hero_title_2')}</span></h1>
      <p>${t('hero_sub')}</p>
      <div class="row" style="justify-content:center">
        <a href="#/search" class="btn btn-primary">${t('hero_cta')}</a>
        <a href="#/faq" class="btn btn-ghost">${t('hero_cta2')}</a>
      </div>
    </section>
    <h2 class="section-title">${t('supported_jobs')}</h2>
    <div class="grid cols-4">${cats}</div>
    <h2 class="section-title">${t('features_title')}</h2>
    <div class="grid cols-3">${feats}</div>`;
}

/* ---------- Search ---------- */
function parseQuery(raw) {
  const q = {};
  const idx = raw.indexOf('?');
  if (idx >= 0) raw.slice(idx + 1).split('&').forEach((kv) => { const [k, v] = kv.split('='); q[k] = decodeURIComponent(v || ''); });
  return q;
}

async function pageSearch(view) {
  const q = parseQuery(currentRoute().raw);
  const { cities } = await API.get('/services/cities');
  const cityOpts = `<option value="">${t('all')}</option>` + cities.map((c) => `<option ${q.city === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
  const catOpts = `<option value="">${t('all')}</option>` + CATEGORIES.map((c) => `<option value="${c}" ${q.category === c ? 'selected' : ''}>${catLabel(c)}</option>`).join('');

  view.innerHTML = `
    <h2 class="section-title">${t('search_title')}</h2>
    <div class="glass card">
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
        <div><label>${t('search_city')}</label><select id="f-city">${cityOpts}</select></div>
        <div><label>${t('search_cat')}</label><select id="f-cat">${catOpts}</select></div>
        <div><label>${t('search_q')}</label><input id="f-q" value="${escapeHtml(q.q || '')}"></div>
        <div style="display:flex;align-items:flex-end"><button class="btn btn-primary" style="width:100%" id="f-go">${t('search_btn')}</button></div>
      </div>
    </div>
    <div id="results" class="grid cols-3" style="margin-top:18px"></div>`;

  const run = async () => {
    const city = document.getElementById('f-city').value;
    const cat = document.getElementById('f-cat').value;
    const qq = document.getElementById('f-q').value;
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (cat) params.set('category', cat);
    if (qq) params.set('q', qq);
    const res = document.getElementById('results');
    res.innerHTML = '<div class="spinner"></div>';
    const { services } = await API.get('/services?' + params.toString());
    if (!services.length) { res.innerHTML = `<p class="muted">${t('no_results')}</p>`; return; }
    res.innerHTML = services.map(serviceCard).join('');
  };
  document.getElementById('f-go').onclick = run;
  run();
}

function serviceCard(s) {
  const cover = s.cover_image
    ? `<img src="${s.cover_image}" alt="">`
    : CAT_ICON[s.category];
  return `<div class="glass card">
    <div class="cover">${cover}</div>
    <span class="badge">${CAT_ICON[s.category]} ${catLabel(s.category)}</span>
    <h3 style="margin:8px 0 4px">${escapeHtml(s.business_name)}</h3>
    <p class="muted" style="font-size:.88rem;min-height:42px">${escapeHtml((s.description || '').slice(0, 80))}</p>
    <div class="row" style="justify-content:space-between;margin-top:6px">
      <span class="chip">📍 ${escapeHtml(s.city)}</span>
      <span class="chip">${Number(s.base_price).toLocaleString()} ${t('toman')}</span>
    </div>
    <a href="#/service/${s.id}" class="btn btn-primary btn-sm" style="width:100%;margin-top:12px">${t('view_profile')}</a>
  </div>`;
}

/* ---------- Service detail + booking ---------- */
async function pageService(view, id) {
  const data = await API.get('/services/' + id);
  const s = data.service;
  const L = I18N[CURRENT_LANG];

  const portfolio = data.portfolio.length
    ? data.portfolio.map((p) => `<div class="glass" style="overflow:hidden;border-radius:14px"><img src="${p.image_path}" alt="${escapeHtml(p.caption || '')}" style="height:140px;width:100%;object-fit:cover"></div>`).join('')
    : `<p class="muted">—</p>`;

  const hoursHtml = data.working_hours.map((h) =>
    `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--glass-brd);padding:6px 0">
       <span>${L.weekdays[h.weekday]}</span>
       <span class="muted">${h.is_off || !h.start_time ? t('off') : `${h.start_time} - ${h.end_time}`}</span>
     </div>`).join('');

  const tnow = Jalali.today();
  view.innerHTML = `
    <div class="glass card">
      <div class="cover" style="height:180px">${s.cover_image ? `<img src="${s.cover_image}">` : CAT_ICON[s.category]}</div>
      <div class="row" style="justify-content:space-between;margin-top:12px">
        <div>
          <span class="badge">${CAT_ICON[s.category]} ${catLabel(s.category)}</span>
          <h2 style="margin:8px 0 2px">${escapeHtml(s.business_name)}</h2>
          <p class="muted">${escapeHtml(s.description || '')}</p>
        </div>
        <div class="center"><div class="stat"><div class="num">${Number(s.base_price).toLocaleString()}</div><div class="lbl">${t('toman')}</div></div></div>
      </div>
      <div class="row" style="margin-top:10px">
        <span class="chip">📍 ${escapeHtml(s.city)}</span>
        ${s.address ? `<span class="chip">🏠 ${escapeHtml(s.address)}</span>` : ''}
        ${s.phone ? `<span class="chip">📞 ${escapeHtml(s.phone)}</span>` : ''}
      </div>
    </div>

    <div class="grid" style="grid-template-columns:1fr;margin-top:18px">
      <div class="glass card">
        <h3>${t('portfolio')}</h3>
        <div class="grid cols-4" style="margin-top:10px">${portfolio}</div>
      </div>
    </div>

    <h2 class="section-title">${t('book_now')}</h2>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:18px" id="book-grid">
      <div class="glass card">
        <h3>${t('select_date')}</h3>
        <div id="calendar" class="calendar"></div>
        <div class="glass card" style="margin-top:8px"><h4>${t('working_hours')}</h4>${hoursHtml}</div>
      </div>
      <div class="glass card">
        <h3>${t('available_slots')}</h3>
        <div id="slots"><p class="muted">${t('pick_date_first')}</p></div>
        <label style="margin-top:14px">${t('description_optional')}</label>
        <textarea id="book-desc"></textarea>
        <button class="btn btn-primary" id="book-btn" style="width:100%;margin-top:12px" disabled>${t('confirm_book')}</button>
      </div>
    </div>`;

  let selectedDate = null, selectedSlot = null;

  const slotsBox = document.getElementById('slots');
  const bookBtn = document.getElementById('book-btn');

  async function loadSlots(date) {
    selectedSlot = null; bookBtn.disabled = true;
    slotsBox.innerHTML = '<div class="spinner"></div>';
    const r = await API.get(`/services/${id}/availability?jdate=${date}`);
    if (r.closed) { slotsBox.innerHTML = `<p class="status status-cancelled">${t('closed_day')} ${r.reason ? '— ' + escapeHtml(r.reason) : ''}</p>`; return; }
    if (!r.slots.length) { slotsBox.innerHTML = `<p class="muted">—</p>`; return; }
    slotsBox.innerHTML = `<div class="slot-grid">${r.slots.map((s) => {
      const taken = s.status !== 'empty';
      return `<div class="slot ${taken ? 'taken' : 'empty'}" data-slot="${s.slot}" ${taken ? '' : 'role="button"'}>${s.slot}</div>`;
    }).join('')}</div>
    <div class="row" style="margin-top:10px;font-size:.78rem">
      <span class="status status-empty">${t('st_empty')}</span>
      <span class="status status-full">${t('st_full')}</span>
    </div>`;
    slotsBox.querySelectorAll('.slot.empty').forEach((el) => el.onclick = () => {
      slotsBox.querySelectorAll('.slot').forEach((x) => x.classList.remove('selected'));
      el.classList.add('selected');
      selectedSlot = el.dataset.slot;
      bookBtn.disabled = false;
    });
  }

  renderJalaliCalendar(document.getElementById('calendar'), {
    year: tnow.jy, month: tnow.jm, minYear: 1400, maxYear: 1440,
    onSelect: (d) => { selectedDate = d; loadSlots(d); },
  });

  bookBtn.onclick = async () => {
    if (!API.user) { toast(t('login_required'), 'err'); openAuth('login'); return; }
    if (!selectedDate || !selectedSlot) return;
    bookBtn.disabled = true;
    try {
      const desc = document.getElementById('book-desc').value;
      const { booking } = await API.post('/bookings', { provider_id: Number(id), jdate: selectedDate, slot: selectedSlot, description: desc });
      // simulated payment immediately
      await API.post(`/payment/${booking.id}/pay`, { outcome: 'success' });
      toast(t('booking_done'), 'ok');
      go('#/bookings');
    } catch (e) {
      toast(e.message, 'err');
      loadSlots(selectedDate);
    }
  };
}

/* ---------- My bookings ---------- */
async function pageMyBookings(view) {
  if (!API.user) { openAuth('login'); view.innerHTML = `<div class="glass card center">${t('login_required')}</div>`; return; }
  const { bookings } = await API.get('/bookings/mine');
  if (!bookings.length) { view.innerHTML = `<h2 class="section-title">${t('my_bookings')}</h2><div class="glass card center muted">${t('no_bookings')}</div>`; return; }
  const rows = bookings.map((b) => `
    <tr>
      <td>${escapeHtml(b.business_name)} <span class="muted">(${catLabel(b.category)})</span></td>
      <td>${b.jdate}</td><td>${b.slot}</td>
      <td><span class="status status-${b.status}">${t('st_' + b.status)}</span></td>
      <td><span class="status ${b.payment_status === 'paid' ? 'status-confirmed' : 'status-pending'}">${b.payment_status === 'paid' ? t('paid') : t('unpaid')}</span></td>
      <td>${b.status !== 'cancelled' ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking(${b.id})">${t('cancel')}</button>` : '—'}</td>
    </tr>`).join('');
  view.innerHTML = `<h2 class="section-title">${t('my_bookings')}</h2>
    <div class="glass card table-wrap"><table>
      <thead><tr><th>${t('service')}</th><th>${t('date')}</th><th>${t('time')}</th><th>${t('status')}</th><th>${t('pay_status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
}
async function cancelBooking(id) {
  try { await API.post(`/bookings/${id}/cancel`); toast(t('saved'), 'ok'); renderApp(); }
  catch (e) { toast(e.message, 'err'); }
}

/* ---------- FAQ / About ---------- */
async function pageFaq(view) {
  const jobs = CATEGORIES.map((c) => `<span class="chip">${CAT_ICON[c]} ${catLabel(c)}</span>`).join(' ');
  const steps = [1, 2, 3, 4].map((i) => `<div class="row" style="align-items:flex-start;gap:10px;margin:8px 0">
    <span class="badge">${i}</span><span>${t('how_' + i)}</span></div>`).join('');
  view.innerHTML = `
    <h2 class="section-title">${t('faq_title')}</h2>
    <div class="glass card"><h3>${t('about_title')}</h3><p class="muted">${t('about_text')}</p></div>
    <div class="glass card" style="margin-top:16px"><h3>${t('how_title')}</h3>${steps}</div>
    <div class="glass card" style="margin-top:16px"><h3>${t('features_title')}</h3>
      <ul style="margin-inline-start:18px;color:var(--text-dim)">
        <li>${t('feat_1_d')}</li><li>${t('feat_2_d')}</li><li>${t('feat_3_d')}</li></ul></div>
    <div class="glass card" style="margin-top:16px"><h3>${t('supported_jobs')}</h3><div class="row" style="margin-top:8px">${jobs}</div></div>`;
}

/* ---------- Contact ---------- */
async function pageContact(view) {
  view.innerHTML = `
    <h2 class="section-title">${t('contact_title')}</h2>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:18px">
      <div class="glass card">
        <form id="contact-form">
          <label>${t('contact_name')}</label><input name="name" required>
          <label>${t('email')}</label><input name="email" type="email" required>
          <label>${t('contact_subject')}</label><input name="subject">
          <label>${t('contact_msg')}</label><textarea name="message" required></textarea>
          <button class="btn btn-primary" style="width:100%;margin-top:14px">${t('send')}</button>
        </form>
      </div>
      <div class="glass card">
        <h3>📍 ${t('our_address')}</h3><p class="muted">${t('address_value')}</p>
        <h3 style="margin-top:14px">📞 ${t('our_phone')}</h3><p class="muted">${t('phone_value')}</p>
        <h3 style="margin-top:14px">🌐 ${t('social')}</h3>
        <div class="row" style="margin-top:8px"><span class="chip">Instagram</span><span class="chip">Telegram</span><span class="chip">X</span></div>
        <div class="glass" style="margin-top:14px;height:160px;border-radius:14px;display:grid;place-items:center" class="muted">🗺️ Map</div>
      </div>
    </div>`;
  document.getElementById('contact-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    try { await API.post('/contact', fd); toast(t('msg_sent'), 'ok'); e.target.reset(); }
    catch (err) { toast(err.message, 'err'); }
  };
}
