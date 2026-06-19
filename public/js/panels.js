/* Provider panel + Admin panel. */

/* =================== PROVIDER PANEL =================== */
async function pageProvider(view) {
  if (!API.user || !['provider', 'admin'].includes(API.user.role)) {
    view.innerHTML = `<div class="glass card center">${t('login_required')}</div>`; openAuth('login'); return;
  }
  const data = await API.get('/providers/me');
  const p = data.provider;
  const L = I18N[CURRENT_LANG];

  const catOpts = CATEGORIES.map((c) => `<option value="${c}" ${p && p.category === c ? 'selected' : ''}>${catLabel(c)}</option>`).join('');
  const slotOpts = [15, 20, 30, 45, 60].map((m) => `<option value="${m}" ${p && p.slot_minutes === m ? 'selected' : ''}>${m}</option>`).join('');

  view.innerHTML = `
    <h2 class="section-title">${t('provider_panel')}</h2>
    <div class="tabs">
      <div class="tab active" data-tab="profile">${t('my_profile')}</div>
      <div class="tab" data-tab="hours">${t('set_hours')}</div>
      <div class="tab" data-tab="bookings">${t('incoming_bookings')}</div>
    </div>
    <div id="pv-body"></div>`;

  const body = document.getElementById('pv-body');
  const tabs = view.querySelectorAll('.tab');
  tabs.forEach((tab) => tab.onclick = () => {
    tabs.forEach((x) => x.classList.remove('active')); tab.classList.add('active');
    renderTab(tab.dataset.tab);
  });

  function renderTab(name) {
    if (name === 'profile') renderProfile();
    else if (name === 'hours') renderHours();
    else renderProviderBookings();
  }

  /* ---- Profile + uploads ---- */
  function renderProfile() {
    body.innerHTML = `
      <div class="glass card">
        <form id="pf">
          <div class="grid" style="grid-template-columns:1fr 1fr;gap:12px">
            <div><label>${t('business_name')}</label><input name="business_name" value="${escapeHtml(p?.business_name || '')}" required></div>
            <div><label>${t('category')}</label><select name="category">${catOpts}</select></div>
            <div><label>${t('city')}</label><input name="city" value="${escapeHtml(p?.city || '')}" required></div>
            <div><label>${t('phone')}</label><input name="phone" value="${escapeHtml(p?.phone || '')}"></div>
            <div><label>${t('base_price')} (${t('toman')})</label><input name="base_price" type="number" min="0" value="${p?.base_price || 0}"></div>
            <div><label>${t('slot_minutes')}</label><select name="slot_minutes">${slotOpts}</select></div>
          </div>
          <label>${t('address')}</label><input name="address" value="${escapeHtml(p?.address || '')}">
          <label>${t('desc_label')}</label><textarea name="description">${escapeHtml(p?.description || '')}</textarea>
          <button class="btn btn-primary" style="margin-top:14px">${t('save')}</button>
        </form>
      </div>
      ${p ? `
      <div class="glass card" style="margin-top:16px">
        <h3>${t('upload_cover')}</h3>
        <div class="cover" style="height:140px;margin:10px 0">${p.cover_image ? `<img src="${p.cover_image}">` : CAT_ICON[p.category]}</div>
        <input type="file" id="cover-file" accept="image/*">
        <button class="btn btn-ghost btn-sm" id="cover-up" style="margin-top:8px">${t('upload_cover')}</button>
      </div>
      <div class="glass card" style="margin-top:16px">
        <h3>${t('portfolio')}</h3>
        <div class="grid cols-4" id="pf-grid" style="margin:10px 0">${(data.portfolio || []).map(portfolioThumb).join('') || `<p class="muted">—</p>`}</div>
        <input type="file" id="pf-file" accept="image/*">
        <button class="btn btn-ghost btn-sm" id="pf-up" style="margin-top:8px">${t('upload_portfolio')}</button>
      </div>` : `<p class="muted" style="margin-top:10px">↑ ${t('my_profile')}</p>`}`;

    document.getElementById('pf').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try { await API.put('/providers/me', fd); toast(t('saved'), 'ok'); pageProvider(view); }
      catch (err) { toast(err.message, 'err'); }
    };
    if (p) {
      document.getElementById('cover-up').onclick = () => uploadImg('cover-file', '/providers/me/cover');
      document.getElementById('pf-up').onclick = () => uploadImg('pf-file', '/providers/me/portfolio');
    }
  }
  function portfolioThumb(img) {
    return `<div class="glass" style="position:relative;overflow:hidden;border-radius:14px">
      <img src="${img.image_path}" style="height:120px;width:100%;object-fit:cover">
      <button class="btn btn-danger btn-sm" style="position:absolute;inset-block-start:6px;inset-inline-end:6px" onclick="delPortfolio(${img.id})">✕</button>
    </div>`;
  }
  async function uploadImg(inputId, url) {
    const f = document.getElementById(inputId).files[0];
    if (!f) { toast('—', 'err'); return; }
    const fd = new FormData(); fd.append('image', f);
    try { await API.postForm(url, fd); toast(t('saved'), 'ok'); pageProvider(view); }
    catch (e) { toast(e.message, 'err'); }
  }

  /* ---- Weekly hours + holidays ---- */
  function renderHours() {
    if (!p) { body.innerHTML = `<div class="glass card muted">${t('my_profile')} →</div>`; return; }
    const map = {}; (data.working_hours || []).forEach((h) => map[h.weekday] = h);
    const rows = L.weekdays.map((name, wd) => {
      const h = map[wd] || {};
      const off = h.is_off || !h.start_time;
      return `<div class="row" data-wd="${wd}" style="justify-content:space-between;border-bottom:1px solid var(--glass-brd);padding:8px 0">
        <strong style="min-width:80px">${name}</strong>
        <label style="margin:0;display:flex;align-items:center;gap:6px"><input type="checkbox" class="h-off" style="width:auto" ${off ? 'checked' : ''}> ${t('off')}</label>
        <span>${t('from')} <input type="time" class="h-start" value="${h.start_time || '09:00'}" style="width:120px"></span>
        <span>${t('to')} <input type="time" class="h-end" value="${h.end_time || '17:00'}" style="width:120px"></span>
      </div>`;
    }).join('');
    const hol = (data.holidays || []).map((x) => `<span class="chip">${x.jdate}${x.reason ? ' — ' + escapeHtml(x.reason) : ''} <a onclick="delHoliday(${x.id})" style="cursor:pointer;color:#ef4444">✕</a></span>`).join(' ') || `<span class="muted">—</span>`;

    body.innerHTML = `
      <div class="glass card"><h3>${t('set_hours')}</h3>${rows}
        <button class="btn btn-primary" id="save-hours" style="margin-top:14px">${t('save')}</button></div>
      <div class="glass card" style="margin-top:16px"><h3>${t('holiday')}</h3>
        <div id="hol-list" style="margin:10px 0">${hol}</div>
        <div class="row"><input id="hol-date" placeholder="1403/01/13" style="max-width:160px"><input id="hol-reason" placeholder="${t('holiday')}" style="max-width:220px">
        <button class="btn btn-ghost btn-sm" id="add-hol">${t('add_holiday')}</button></div>
        <p class="muted" style="font-size:.8rem;margin-top:6px">${t('date')}: yyyy/mm/dd</p></div>`;

    document.getElementById('save-hours').onclick = async () => {
      const hours = [...body.querySelectorAll('[data-wd]')].map((row) => ({
        weekday: Number(row.dataset.wd),
        is_off: row.querySelector('.h-off').checked,
        start_time: row.querySelector('.h-start').value,
        end_time: row.querySelector('.h-end').value,
      }));
      try { await API.put('/providers/me/hours', { hours }); toast(t('saved'), 'ok'); }
      catch (e) { toast(e.message, 'err'); }
    };
    document.getElementById('add-hol').onclick = async () => {
      const jdate = document.getElementById('hol-date').value.trim();
      const reason = document.getElementById('hol-reason').value.trim();
      try { await API.post('/providers/me/holidays', { jdate, reason }); toast(t('saved'), 'ok'); pageProvider(view); }
      catch (e) { toast(e.message, 'err'); }
    };
  }

  /* ---- Incoming bookings ---- */
  async function renderProviderBookings(status = '') {
    body.innerHTML = `<div class="tabs" id="pb-filter">
        ${['', 'pending', 'confirmed', 'cancelled'].map((s) => `<div class="tab ${s === status ? 'active' : ''}" data-st="${s}">${s ? t('st_' + s) : t('filter_all')}</div>`).join('')}
      </div><div id="pb-table"><div class="spinner"></div></div>`;
    body.querySelectorAll('#pb-filter .tab').forEach((tb) => tb.onclick = () => renderProviderBookings(tb.dataset.st));
    const { bookings } = await API.get('/providers/me/bookings' + (status ? '?status=' + status : ''));
    const box = document.getElementById('pb-table');
    if (!bookings.length) { box.innerHTML = `<p class="muted">${t('no_bookings')}</p>`; return; }
    box.innerHTML = `<div class="glass card table-wrap"><table>
      <thead><tr><th>${t('customer')}</th><th>${t('date')}</th><th>${t('time')}</th><th>${t('status')}</th><th>${t('pay_status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${bookings.map((b) => `<tr>
        <td>${escapeHtml(b.customer_name)}<br><span class="muted" style="font-size:.8rem">${escapeHtml(b.customer_phone || '')}</span></td>
        <td>${b.jdate}</td><td>${b.slot}</td>
        <td><span class="status status-${b.status}">${t('st_' + b.status)}</span></td>
        <td>${b.payment_status === 'paid' ? t('paid') : t('unpaid')}</td>
        <td>
          ${b.status !== 'confirmed' ? `<button class="btn btn-sm btn-primary" onclick="setPvStatus(${b.id},'confirmed')">${t('confirm')}</button>` : ''}
          ${b.status !== 'cancelled' ? `<button class="btn btn-sm btn-danger" onclick="setPvStatus(${b.id},'cancelled')">${t('cancel')}</button>` : ''}
        </td></tr>`).join('')}</tbody></table></div>`;
  }
  window.__renderPvBookings = renderProviderBookings;

  renderProfile();
}
async function delPortfolio(id) { try { await API.del('/providers/me/portfolio/' + id); toast(t('saved'), 'ok'); renderApp(); } catch (e) { toast(e.message, 'err'); } }
async function delHoliday(id) { try { await API.del('/providers/me/holidays/' + id); toast(t('saved'), 'ok'); renderApp(); } catch (e) { toast(e.message, 'err'); } }
async function setPvStatus(id, status) { try { await API.post(`/providers/me/bookings/${id}/status`, { status }); toast(t('saved'), 'ok'); window.__renderPvBookings && window.__renderPvBookings(); } catch (e) { toast(e.message, 'err'); } }

/* =================== ADMIN PANEL =================== */
async function pageAdmin(view) {
  if (!API.user || API.user.role !== 'admin') { view.innerHTML = `<div class="glass card center">${t('login_required')}</div>`; openAuth('admin'); return; }
  const stats = await API.get('/admin/stats');
  const statCards = [
    ['stat_users', stats.users], ['stat_providers', stats.providers],
    ['stat_bookings', stats.bookings], ['stat_revenue', Number(stats.revenue).toLocaleString()],
  ].map(([k, v]) => `<div class="glass stat"><div class="num">${v}</div><div class="lbl">${t(k)}</div></div>`).join('');

  view.innerHTML = `
    <h2 class="section-title">${t('admin_panel')}</h2>
    <div class="grid cols-4">${statCards}</div>
    <div class="tabs" style="margin-top:18px">
      <div class="tab active" data-tab="bookings">${t('tab_bookings')}</div>
      <div class="tab" data-tab="users">${t('tab_users')}</div>
      <div class="tab" data-tab="providers">${t('tab_providers')}</div>
      <div class="tab" data-tab="messages">${t('tab_messages')}</div>
    </div>
    <div id="ad-body"></div>`;

  const body = document.getElementById('ad-body');
  const tabs = view.querySelectorAll('.tab');
  tabs.forEach((tab) => tab.onclick = () => { tabs.forEach((x) => x.classList.remove('active')); tab.classList.add('active'); route(tab.dataset.tab); });
  function route(n) { if (n === 'bookings') adBookings(); else if (n === 'users') adUsers(); else if (n === 'providers') adProviders(); else adMessages(); }

  async function adBookings(status = '') {
    body.innerHTML = `
      <div class="row" style="justify-content:space-between;margin-bottom:12px">
        <div class="tabs" id="ad-filter" style="margin:0">
          ${['', 'pending', 'confirmed', 'cancelled'].map((s) => `<div class="tab ${s === status ? 'active' : ''}" data-st="${s}">${s ? t('st_' + s) : t('filter_all')}</div>`).join('')}
        </div>
        <a class="btn btn-primary btn-sm" href="/api/admin/bookings/export${status ? '?status=' + status : ''}" id="export-btn">⬇ ${t('export_excel')}</a>
      </div>
      <div id="ad-table"><div class="spinner"></div></div>`;
    // export needs auth header -> handle via JS download
    document.getElementById('export-btn').onclick = (e) => { e.preventDefault(); downloadExport(status); };
    body.querySelectorAll('#ad-filter .tab').forEach((tb) => tb.onclick = () => adBookings(tb.dataset.st));
    const { bookings } = await API.get('/admin/bookings' + (status ? '?status=' + status : ''));
    const box = document.getElementById('ad-table');
    box.innerHTML = `<div class="glass card table-wrap"><table>
      <thead><tr><th>#</th><th>${t('customer')}</th><th>${t('service')}</th><th>${t('city')}</th><th>${t('date')}</th><th>${t('time')}</th><th>${t('status')}</th><th>${t('pay_status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${bookings.map((b) => `<tr>
        <td>${b.id}</td><td>${escapeHtml(b.customer)}</td>
        <td>${escapeHtml(b.business_name)}<br><span class="muted" style="font-size:.78rem">${catLabel(b.category)}</span></td>
        <td>${escapeHtml(b.city)}</td><td>${b.jdate}</td><td>${b.slot}</td>
        <td><span class="status status-${b.status}">${t('st_' + b.status)}</span></td>
        <td>${b.payment_status === 'paid' ? t('paid') : t('unpaid')}</td>
        <td>
          <select onchange="adSetStatus(${b.id}, this.value)" style="width:auto;padding:5px 8px">
            ${['pending', 'confirmed', 'cancelled'].map((s) => `<option value="${s}" ${b.status === s ? 'selected' : ''}>${t('st_' + s)}</option>`).join('')}
          </select>
        </td></tr>`).join('')}</tbody></table></div>`;
  }
  window.__adBookings = adBookings;

  async function downloadExport(status) {
    try {
      const res = await fetch('/api/admin/bookings/export' + (status ? '?status=' + status : ''), { headers: { Authorization: 'Bearer ' + API.token } });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'bookings.xlsx'; a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { toast(e.message, 'err'); }
  }

  async function adUsers() {
    body.innerHTML = '<div class="spinner"></div>';
    const { users } = await API.get('/admin/users');
    body.innerHTML = `<div class="glass card table-wrap"><table>
      <thead><tr><th>#</th><th>${t('full_name')}</th><th>${t('email')}</th><th>${t('register_as')}</th><th>${t('phone')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${users.map((u) => `<tr><td>${u.id}</td><td>${escapeHtml(u.full_name)}</td><td>${escapeHtml(u.email)}</td>
        <td><span class="chip">${u.role}</span></td><td>${escapeHtml(u.phone || '—')}</td>
        <td>${u.role !== 'admin' ? `<button class="btn btn-danger btn-sm" onclick="adDelUser(${u.id})">${t('delete')}</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  }
  window.__adUsers = adUsers;

  async function adProviders() {
    body.innerHTML = '<div class="spinner"></div>';
    const { providers } = await API.get('/admin/providers');
    body.innerHTML = `<div class="glass card table-wrap"><table>
      <thead><tr><th>#</th><th>${t('business_name')}</th><th>${t('category')}</th><th>${t('city')}</th><th>${t('email')}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
      <tbody>${providers.map((p) => `<tr><td>${p.id}</td><td>${escapeHtml(p.business_name)}</td><td>${catLabel(p.category)}</td>
        <td>${escapeHtml(p.city)}</td><td>${escapeHtml(p.owner_email)}</td>
        <td><span class="status ${p.is_active ? 'status-confirmed' : 'status-cancelled'}">${p.is_active ? '✓' : '✕'}</span></td>
        <td><button class="btn btn-ghost btn-sm" onclick="adToggle(${p.id})">${t('toggle')}</button></td></tr>`).join('')}</tbody></table></div>`;
  }
  window.__adProviders = adProviders;

  async function adMessages() {
    body.innerHTML = '<div class="spinner"></div>';
    const { messages } = await API.get('/admin/messages');
    body.innerHTML = messages.length ? `<div class="grid cols-3">${messages.map((m) => `
      <div class="glass card"><strong>${escapeHtml(m.name)}</strong> <span class="muted">${escapeHtml(m.email)}</span>
      <p style="margin-top:6px"><b>${escapeHtml(m.subject || '')}</b></p><p class="muted">${escapeHtml(m.message)}</p>
      <p class="muted" style="font-size:.75rem;margin-top:6px">${m.created_at}</p></div>`).join('')}</div>` : `<p class="muted">—</p>`;
  }

  adBookings();
}
async function adSetStatus(id, status) { try { await API.post(`/admin/bookings/${id}/status`, { status }); toast(t('saved'), 'ok'); } catch (e) { toast(e.message, 'err'); } }
async function adDelUser(id) { try { await API.del('/admin/users/' + id); toast(t('saved'), 'ok'); window.__adUsers && window.__adUsers(); } catch (e) { toast(e.message, 'err'); } }
async function adToggle(id) { try { await API.post(`/admin/providers/${id}/toggle`); toast(t('saved'), 'ok'); window.__adProviders && window.__adProviders(); } catch (e) { toast(e.message, 'err'); } }
