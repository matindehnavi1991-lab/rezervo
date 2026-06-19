/* Thin fetch wrapper + shared helpers (auth token, toasts). */
const API = {
  token: localStorage.getItem('token') || null,
  user: null,

  setAuth(token, user) {
    this.token = token; this.user = user;
    if (token) localStorage.setItem('token', token); else localStorage.removeItem('token');
  },

  async req(method, path, body, isForm) {
    const headers = {};
    if (this.token) headers.Authorization = 'Bearer ' + this.token;
    let payload;
    if (isForm) { payload = body; }
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch('/api' + path, { method, headers, body: payload });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
    return data;
  },
  get(p) { return this.req('GET', p); },
  post(p, b) { return this.req('POST', p, b); },
  put(p, b) { return this.req('PUT', p, b); },
  del(p) { return this.req('DELETE', p); },
  postForm(p, form) { return this.req('POST', p, form, true); },
};

function toast(msg, type = 'info') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3200);
}

const CAT_ICON = { medical: '🩺', barber: '✂️', beauty: '💅', technician: '🔧' };
function catLabel(c) { return t('cat_' + c) || c; }

function openModal(html) {
  const ov = document.getElementById('modal-overlay');
  ov.querySelector('.modal').innerHTML =
    `<button class="icon-btn modal-close" onclick="closeModal()">✕</button>` + html;
  ov.classList.add('open');
}
function closeModal() { document.getElementById('modal-overlay').classList.remove('open'); }

function go(route) { location.hash = route; }
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
