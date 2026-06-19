/* Core: theme, header, router, auth modals. */

/* ---------- Theme ---------- */
function applyTheme() {
  const th = localStorage.getItem('theme') || 'dark';
  document.documentElement.dataset.theme = th;
}
function toggleTheme() {
  const cur = localStorage.getItem('theme') || 'dark';
  localStorage.setItem('theme', cur === 'dark' ? 'light' : 'dark');
  applyTheme();
  renderHeader();
}

/* ---------- Header ---------- */
function renderHeader() {
  const th = localStorage.getItem('theme') || 'dark';
  const u = API.user;
  const links = [
    ['#/', 'nav_home'],
    ['#/search', 'nav_search'],
    ['#/faq', 'nav_faq'],
    ['#/contact', 'nav_contact'],
  ];
  if (u) links.push(['#/bookings', 'nav_bookings']);
  if (u && (u.role === 'provider')) links.push(['#/provider', 'nav_provider']);
  if (u && u.role === 'admin') links.push(['#/admin', 'nav_admin']);

  const cur = location.hash || '#/';
  const linkHtml = links.map(([h, k]) =>
    `<a href="${h}" class="${cur === h ? 'active' : ''}">${t(k)}</a>`).join('');

  const authHtml = u
    ? `<span class="chip">👤 ${escapeHtml(u.full_name)}</span>
       <button class="btn btn-ghost btn-sm" onclick="doLogout()">${t('logout')}</button>`
    : `<button class="btn btn-ghost btn-sm" onclick="openAuth('login')">${t('login')}</button>
       <button class="btn btn-primary btn-sm" onclick="openAuth('register')">${t('register')}</button>`;

  document.getElementById('header').innerHTML = `
    <header class="nav">
      <a href="#/" class="brand"><span class="logo">⏰</span>${t('brand')}</a>
      <nav class="nav-links">${linkHtml}</nav>
      <div class="nav-spacer"></div>
      <div class="nav-tools">
        <button class="icon-btn" title="${t('language')}" onclick="setLang('${CURRENT_LANG === 'fa' ? 'en' : 'fa'}')">${CURRENT_LANG === 'fa' ? 'EN' : 'فا'}</button>
        <button class="icon-btn" title="${t('theme')}" onclick="toggleTheme()">${th === 'dark' ? '☀️' : '🌙'}</button>
        ${authHtml}
      </div>
    </header>`;
}

/* ---------- Auth ---------- */
function openAuth(mode) {
  const isReg = mode === 'register';
  openModal(`
    <h3>${isReg ? t('register') : t('login')}</h3>
    <form id="auth-form">
      ${isReg ? `<label>${t('full_name')}</label><input name="full_name" required>
                 <div class="field-error" data-for="full_name"></div>` : ''}
      <label>${t('email')}</label><input name="email" type="email" required>
      <div class="field-error" data-for="email"></div>
      <label>${t('password')}</label><input name="password" type="password" required minlength="6">
      <div class="field-error" data-for="password"></div>
      ${isReg ? `<label>${t('phone')}</label><input name="phone">
                 <label>${t('register_as')}</label>
                 <select name="role"><option value="user">${t('role_user')}</option>
                 <option value="provider">${t('role_provider')}</option></select>` : ''}
      <button class="btn btn-primary" style="width:100%;margin-top:16px">${isReg ? t('register') : t('login')}</button>
      <p class="center muted" style="margin-top:12px;cursor:pointer" onclick="openAuth('${isReg ? 'login' : 'register'}')">
        ${isReg ? t('have_account') : t('no_account')}</p>
      ${!isReg ? `<p class="center muted" style="margin-top:6px;cursor:pointer" onclick="openAuth('admin')">${t('admin_login')}</p>` : ''}
    </form>`);
  if (mode === 'admin') {
    // reuse login form but flag admin scope
    document.querySelector('#auth-form').dataset.scope = 'admin';
    document.querySelector('.modal h3').textContent = t('admin_login');
  }
  document.getElementById('auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    clearErrors(e.target);
    try {
      let r;
      if (isReg) r = await API.post('/auth/register', fd);
      else r = await API.post('/auth/login', { ...fd, scope: e.target.dataset.scope });
      API.setAuth(r.token, r.user);
      closeModal();
      renderHeader();
      toast(t('saved'), 'ok');
      if (r.user.role === 'admin') go('#/admin');
      else if (r.user.role === 'provider') go('#/provider');
      else renderApp();
    } catch (err) { toast(err.message, 'err'); }
  };
}
function clearErrors(form) { form.querySelectorAll('.field-error').forEach((e) => e.textContent = ''); }

async function doLogout() {
  try { await API.post('/auth/logout'); } catch (_) {}
  API.setAuth(null, null);
  renderHeader();
  go('#/');
}

async function loadSession() {
  if (!API.token) return;
  try {
    const r = await API.get('/auth/me');
    API.user = r.user; API.user.providerId = r.providerId;
  } catch (_) { API.setAuth(null, null); }
}

/* ---------- Router ---------- */
const ROUTES = {
  '': pageHome, '/': pageHome,
  '/search': pageSearch,
  '/service': pageService,   // #/service/:id
  '/bookings': pageMyBookings,
  '/provider': pageProvider,
  '/admin': pageAdmin,
  '/faq': pageFaq,
  '/contact': pageContact,
};

function currentRoute() {
  const hash = (location.hash || '#/').slice(1);
  const [path, ...rest] = hash.split('/').filter((x, i) => true);
  // normalize: hash like "/service/3"
  const parts = hash.split('/');           // ["", "service", "3"]
  const base = '/' + (parts[1] || '');
  return { base, param: parts[2] || null, raw: hash };
}

async function renderApp() {
  closeModal();            // never leave a stale modal across route renders
  renderHeader();
  const { base, param } = currentRoute();
  const view = document.getElementById('view');
  const fn = ROUTES[base] || ROUTES['/'];
  view.innerHTML = '<div class="spinner"></div>';
  try { await fn(view, param); }
  catch (e) { view.innerHTML = `<div class="glass card center"><p>${escapeHtml(e.message)}</p></div>`; }
  window.scrollTo(0, 0);
}
window.renderApp = renderApp;

window.addEventListener('hashchange', renderApp);
window.addEventListener('DOMContentLoaded', async () => {
  applyTheme();
  // Set dir/lang WITHOUT rendering yet — avoids a first render before the
  // session loads (which would wrongly pop the login modal on gated pages).
  document.documentElement.lang = I18N[CURRENT_LANG].lang;
  document.documentElement.dir = I18N[CURRENT_LANG].dir;
  await loadSession();
  renderApp();
});
