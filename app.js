{
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const fmt = (n, d = 2) => (Number.isFinite(n) ? n : 0).toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
const ASSETS = ['./', 'index.html', 'app.js', 'data.js', 'map.json', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
// Leaflet 1.9.4 depuis cdnjs, vérifié par empreinte SRI ; mis en cache par le service worker pour le mode avion
const LEAF = {js: ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js', 'sha512-BwHfrr4c9kmRkLw6iXFdzcdWV/PGkVgiIyIWLLlTSXzWQzxuSg4DiQUCpauz/EWjgk5TYQqX/kvn9pG1NpYfqg=='], css: ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css', 'sha512-Zcn6bjR/8RZbLEpLIeOwNtzREBAJnUKESxces60Mpoj+2okopSAcSUIUOseddDm0cxnGQzxIR7vJgsLZbdLE3w==']};

/* ---------- Heure de Shenzhen (UTC+8) ---------- */
const szNow = () => new Date(Date.now() + 8 * 3600e3); // lire avec getUTC*
const szDate = () => szNow().toISOString().slice(0, 10);
const atTime = (d, t) => new Date(`${d}T${t}:00+08:00`);

/* ---------- Stockage : IndexedDB, repli mémoire ---------- */
const DB = (() => {
  let db = null; const mem = {kv: new Map(), photos: new Map()};
  const open = () => new Promise(res => {
    try {
      const r = indexedDB.open('szcc', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
      r.onsuccess = () => { db = r.result; res(true); };
      r.onerror = () => res(false);
    } catch { res(false); }
  });
  const tx = (store, mode, fn) => new Promise((res, rej) => {
    if (!db) { try { res(fn(null, mem[store])); } catch (e) { rej(e); } return; }
    const t = db.transaction(store, mode), s = t.objectStore(store); let out;
    const q = fn(s); if (q) q.onsuccess = () => { out = q.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
  return {
    open, get ok() { return !!db; },
    get: (st, k) => tx(st, 'readonly', (s, m) => s ? s.get(k) : m.get(k)),
    put: (st, k, v) => tx(st, 'readwrite', (s, m) => s ? s.put(v, k) : void m.set(k, v)),
    del: (st, k) => tx(st, 'readwrite', (s, m) => s ? s.delete(k) : void m.delete(k)),
    keys: st => tx(st, 'readonly', (s, m) => s ? s.getAllKeys() : [...m.keys()]),
    clear: st => tx(st, 'readwrite', (s, m) => s ? s.clear() : void m.clear())
  };
})();

const seedDays = () => DAYS.map(d => ({...clone(d), items: d.items.map(i => ({...i, id: uid()}))}));
const S = {
  budget: {total: null, rate: 7.2284, rateAt: Date.parse('2026-12-11T16:00:00+01:00'), rateSrc: 'BCE via Frankfurter (taux du 11/12/2026)', exps: []},
  products: [], suppliers: [], days: seedDays(),
  settings: {hostelZh: '', hostelEn: '', flightOut: '', flightBack: '', checkout: '', eco: false},
  weather: null, done: {}, wish: [], carnet: null, priv: null
};
const KEYS = ['budget', 'products', 'suppliers', 'days', 'settings', 'weather', 'done', 'wish', 'carnet', 'priv'];
const timers = {};
// Carnet de référence consulté sans droit d'écriture : rien n'est écrit sauf les préférences locales (cases cochées, météo)
const save = k => { if (MODE !== 'own' && !LOCAL_KEYS.includes(k)) return; if (SYNC.includes(k)) { STAMPS[k] = Date.now(); DB.put('kv', 'stamps', STAMPS).catch(() => {}); queuePush(k); } clearTimeout(timers[k]); timers[k] = setTimeout(() => DB.put('kv', k, S[k]).catch(() => toast('Enregistrement impossible sur cet appareil')), 120); };
const saveNow = k => MODE === 'own' || LOCAL_KEYS.includes(k) ? DB.put('kv', k, S[k]) : Promise.resolve();

/* ---------- Icônes ---------- */
const I = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  explore: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  scout: '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>',
  budget: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  itinerary: '<path d="M6 4v16M6 6h11l-2 3 2 3H6"/>',
  suppliers: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17c1-2 2.5-3 4-3s3 1 4 3"/>',
  food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
  nightlife: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
  essentials: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>',
  offline: '<path d="M12 3v12M7 10l5 5 5-5M5 20h14"/>',
  reglages: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', unlock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 7.6-1.8"/>',
  carte: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>', insolite: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  calendrier: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/>',
  adresses: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/><path d="M4 21h16"/>',
  souhaits: '<path d="M12 20s-7.5-4.6-9-9.4C1.9 7 4 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4 20 4 22.1 7 21 10.6 19.5 15.4 12 20 12 20z"/>',
  compte: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/>',
  admin: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><circle cx="12" cy="11" r="2.5"/><path d="M8.5 17c.8-1.6 2-2.4 3.5-2.4s2.7.8 3.5 2.4"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
  metro: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 17l-2 4M15 17l2 4M9 14h.01M15 14h.01"/>',
  home2: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  pause: '<path d="M4 18h16M6 18v-5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M8 11V7a4 4 0 0 1 8 0v4"/>',
  chine: '<path d="M12 3l2.1 6.5H21l-5.5 4 2.1 6.5-5.6-4-5.6 4 2.1-6.5L3 9.5h6.9z"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'
};
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/* ---------- Thème clair / sombre ---------- */
const themeBtn = $('#theme');
function setTheme(t, store) {
  document.documentElement.dataset.theme = t;
  themeBtn.setAttribute('aria-checked', String(t === 'dark'));
  $('#tc').setAttribute('content', t === 'dark' ? '#000000' : '#FFFFFF');
  if (store) try { localStorage.setItem('szcc-theme', t); } catch {}
  document.dispatchEvent(new Event('szcc-theme'));
}
setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
themeBtn.onclick = () => setTheme(themeBtn.getAttribute('aria-checked') === 'true' ? 'light' : 'dark', true);
let tx0 = null;
themeBtn.addEventListener('touchstart', e => { tx0 = e.touches[0].clientX; }, {passive: true});
themeBtn.addEventListener('touchend', e => { if (tx0 === null) return; const dx = e.changedTouches[0].clientX - tx0; tx0 = null; if (Math.abs(dx) > 12) { e.preventDefault(); setTheme(dx > 0 ? 'dark' : 'light', true); } });

/* ---------- Navigation ---------- */
const TABS = [['home', 'Home'], ['explore', 'Explore'], ['scout', 'Scout'], ['suppliers', 'Fournisseurs'], ['more', 'Plus']];
const MORE = [['calendrier', 'Calendrier', 'Le voyage jour par jour, export agenda'], ['adresses', 'Adresses', 'Par quartier, rangées par domaine'], ['souhaits', 'Liste de souhaits', 'À acheter avant le départ ou sur place'], ['carte', 'Carte', 'Plan réel hors ligne : rues, métro, adresses'], ['insolite', 'À ne pas manquer', 'Lever du soleil, points de vue, insolite'], ['budget', 'Budget', 'Dépenses en € et ¥, taux du jour'], ['itinerary', 'Programme', 'Les 4 jours, modifiables'], ['food', 'Manger', 'Sans porc, petit budget'], ['nightlife', 'After dark', 'Soirées gratuites ou presque'], ['essentials', 'Essentiels', 'Paiement, urgences, phrases'], ['offline', 'Offline Center', 'Préparer le mode avion'], ['reglages', 'Réglages', 'Adresses, vols, sources'], ['compte', 'Compte', 'Connexion, accès, mon carnet, rappels'], ['admin', 'Admin', 'Comptes, accès par section, contenu privé']];
const VIEWS = ['chine', ...TABS.map(t => t[0]), ...MORE.map(m => m[0])];
$('#tabs').innerHTML = TABS.map(([k, l]) => `<a href="#${k}" data-v="${k}">${ic(k, 24)}<span>${l}</span></a>`).join('');
$('#rail').insertAdjacentHTML('beforeend', '<a href="#chine" data-v="chine">' + ic('chine') + 'Chine</a><div class="sep"></div>' + TABS.slice(0, 4).map(([k, l]) => `<a href="#${k}" data-v="${k}">${ic(k)}${l}</a>`).join('') + '<div class="sep"></div>' + MORE.map(([k, l]) => `<a href="#${k}" data-v="${k}" ${k === 'admin' ? 'class="adm-only"' : ''}>${ic(k)}${l}</a>`).join(''));
$('#morelist').innerHTML = MORE.map(([k, l, d]) => `<a class="row ${k === 'admin' ? 'adm-only' : ''}" href="#${k}" style="text-decoration:none;align-items:center"><span class="gold">${ic(k, 22)}</span><span class="grow"><b>${l}</b><br><span class="small muted">${d}</span></span><span class="muted">${ic('chev')}</span></a>`).join('');

const RENDER = {};
function route() {
  let v = location.hash.slice(1); if (!VIEWS.includes(v)) v = 'chine';
  document.documentElement.classList.toggle('intro', v === 'chine');
  $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
  const tab = MORE.some(m => m[0] === v) ? 'more' : v;
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === tab));
  $$('#rail a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  const city = MODE === 'own' && S.carnet && !S.carnet.ref ? S.carnet.title : 'Shenzhen';
  $('#ttl').textContent = v === 'chine' ? '' : v === 'home' ? city : `${city} · ${$('#v-' + v).dataset.t}`;
  RENDER[v]?.(); window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ---------- Feuille modale + toast ---------- */
const sheet = $('#sheet'), pane = $('#pane');
function openSheet(title, html, onReady) {
  pane.innerHTML = `<div class="bar2"><h3>${esc(title)}</h3><button class="btn sm" data-close>Fermer</button></div>${html}`;
  sheet.classList.add('on'); document.body.style.overflow = 'hidden'; onReady?.(pane);
}
function closeSheet() { sheet.classList.remove('on'); document.body.style.overflow = ''; pane.innerHTML = ''; }
sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('[data-close]')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) closeSheet(); });
function confirmSheet(msg, yes, fn) {
  openSheet('Confirmer', `<p>${esc(msg)}</p><div style="display:flex;gap:10px;margin-top:18px"><button class="btn p" id="cfy">${esc(yes)}</button><button class="btn" data-close>Annuler</button></div>`, p => { $('#cfy', p).onclick = () => { closeSheet(); fn(); }; });
}
const toastEl = document.createElement('div');
toastEl.setAttribute('role', 'status');
toastEl.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;background:#17191D;color:#F7F5F0;padding:10px 16px;border-radius:999px;font-size:14px;font-weight:600;opacity:0;transition:opacity .2s;pointer-events:none;max-width:90vw;text-align:center';
document.body.append(toastEl);
let tt; function toast(m) { toastEl.textContent = m; toastEl.style.opacity = 1; clearTimeout(tt); tt = setTimeout(() => toastEl.style.opacity = 0, 2200); }
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast('Copié'); }
  catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); toast('Copié'); } catch { toast('Copie impossible'); } a.remove(); }
}

/* ---------- Réseau ---------- */
let syncing = false;
function netUI() {
  const n = $('#net'), on = navigator.onLine;
  n.className = 'net' + (syncing ? ' sync' : on ? '' : ' off');
  n.lastElementChild.textContent = syncing ? 'SYNCHRONISATION' : on ? 'ONLINE' : 'OFFLINE';
}
addEventListener('online', () => { netUI(); sync(); pushDirty(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#v-home').classList.contains('on')) countdown(); });
addEventListener('offline', netUI);
const STALE = 3 * 3600e3;
async function sync(force) {
  if (!navigator.onLine || syncing) return;
  if (!force && (S.settings.eco || (S.weather && Date.now() - S.weather.at < STALE && S.budget.rateAt && Date.now() - S.budget.rateAt < STALE))) return;
  syncing = true; netUI();
  await Promise.allSettled([fetchWeather(), fetchRate(true)]);
  try { const r = await navigator.serviceWorker?.getRegistration(); r?.update(); } catch {}
  syncing = false; netUI(); RENDER.home?.();
}
async function getJSON(u) { const c = new AbortController(); const t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(u, {signal: c.signal, cache: 'no-store'}); if (!r.ok) throw 0; return await r.json(); } finally { clearTimeout(t); } }
async function fetchWeather() {
  try {
    const j = await getJSON('https://api.open-meteo.com/v1/forecast?latitude=22.54&longitude=114.06&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=Asia%2FShanghai&forecast_days=7');
    S.weather = {at: Date.now(), t: j.current.temperature_2m, code: j.current.weather_code, daily: j.daily.time.map((d, i) => ({d, max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], code: j.daily.weather_code[i]}))};
    save('weather'); return true;
  } catch { return false; }
}
async function fetchRate(silent) {
  const tries = [['https://api.frankfurter.dev/v1/latest?base=EUR&symbols=CNY', j => j.rates.CNY, 'BCE via Frankfurter'], ['https://open.er-api.com/v6/latest/EUR', j => j.rates.CNY, 'ExchangeRate-API']];
  for (const [u, pick, name] of tries) {
    try { const r = +pick(await getJSON(u)); if (r > 0) { S.budget.rate = Math.round(r * 10000) / 10000; S.budget.rateAt = Date.now(); S.budget.rateSrc = name; save('budget'); LS.set('szcc-rate', {rate: S.budget.rate, at: S.budget.rateAt, src: name}); if (!silent) toast('Taux actualisé : 1 € = ' + fmt(r, 4) + ' ¥'); return true; } } catch {}
  }
  if (!silent) toast('Pas de connexion : taux conservé');
  return false;
}
const ago = t => { if (!t) return 'jamais'; const m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'à l’instant'; if (m < 60) return `il y a ${m} min`; const h = Math.round(m / 60); return h < 48 ? `il y a ${h} h` : new Date(t).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); };
const WX = c => c === 0 ? 'Ciel clair' : c <= 3 ? 'Nuageux' : c <= 48 ? 'Brouillard' : c <= 67 ? 'Pluie' : c <= 77 ? 'Neige' : c <= 82 ? 'Averses' : 'Orage';

/* ---------- Budget : calculs ---------- */
const toEUR = (a, cur) => cur === 'EUR' ? a : a / S.budget.rate;
const toCNY = eur => eur * S.budget.rate;
const engagedEUR = () => TRIP.engaged.reduce((s, e) => s + e.eur, 0);
const spentEUR = () => S.budget.exps.reduce((s, e) => s + toEUR(+e.amount, e.cur), 0);
function daysLeft() { const t = szDate(); if (t < TRIP.start) return 4; if (t > TRIP.end) return 0; return Math.round((new Date(TRIP.end) - new Date(t)) / 864e5) + 1; }

/* ---------- Programme : étapes ---------- */
const trLine = i => i.tr ? `<span class="trl">${ic('route', 13)} ${esc(i.tr)}</span>` : '';
const lastLine = d => d && d.last ? `<div class="lastm">${ic('metro', 16)}<span><b>Dernier transport</b> · ${esc(d.last)}</span></div>` : '';
function flat() { return S.days.flatMap(d => d.items.map(i => ({...i, d: d.d, day: d.t, ts: atTime(d.d, i.at || '00:00')}))).sort((a, b) => a.ts - b.ts); }

const mapLinks = (ll, name) => ll
  ? `<a class="btn sm" href="https://maps.apple.com/?ll=${ll[0]},${ll[1]}&q=${encodeURIComponent(name)}" target="_blank" rel="noopener">Apple Plans</a><a class="btn sm" href="https://uri.amap.com/marker?position=${ll[1]},${ll[0]}&name=${encodeURIComponent(name)}&coordinate=wgs84" target="_blank" rel="noopener">Amap</a>`
  : `<a class="btn sm" href="https://maps.apple.com/?q=${encodeURIComponent(name)}&near=22.54,114.06" target="_blank" rel="noopener">Apple Plans</a><a class="btn sm" href="https://uri.amap.com/search?keyword=${encodeURIComponent(name)}&city=440300" target="_blank" rel="noopener">Amap</a>`;
const conf = c => `<span class="tag ${c === 'confirmé' ? 'ok' : c === 'estimé' ? '' : 'warn'}">${esc(c)}</span>`;
const srcLink = k => SRC[k] ? `<a href="${SRC[k].u}" target="_blank" rel="noopener" class="small muted">${esc(SRC[k].t)}</a>` : '';

/* ---------- Carte réelle : Leaflet + extrait OpenStreetMap embarqué (map.json) ---------- */
const MAPC = {
  light: {out: '#E3E7ED', land: '#F6F8FB', green: '#D9EBDA', water: '#C9DDF2', river: '#B4CDEA', m: '#E3A14B', p: '#C3CCD8', s: '#D1D8E2', t: '#DFE4EB', cas: '#FFFFFF', stF: '#FFFFFF', stS: '#0A1220', ink: '#0A1220', halo: '#FFFFFF', addr: '#1F4E8C', pause: '#1E7F4F', vues: '#7A4FB0', insolite: '#DE2910', rep: '#0A1220'},
  dark: {out: '#161B22', land: '#0F151E', green: '#10261A', water: '#06182C', river: '#0B2B4A', m: '#8C6A31', p: '#3B4759', s: '#2D3747', t: '#232B36', cas: '#000000', stF: '#000000', stS: '#E6ECF3', ink: '#FFFFFF', halo: '#000000', addr: '#8DB5EC', pause: '#5BD08F', vues: '#B48DE0', insolite: '#FF4A33', rep: '#FFFFFF'}
};
const MAPB = [[22.45, 113.76], [22.71, 114.24]];
const theme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
const lighten = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.round(v + (255 - v) * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const lineCol = c => theme() === 'dark' ? lighten(c, .22) : c;
const inkOn = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 165 ? '#0A1220' : '#FFFFFF'; };
// Polylignes encodées (algorithme Google, précision 5)
function decPoly(s) {
  const o = []; let i = 0, la = 0, lo = 0;
  while (i < s.length) {
    let b, sh = 0, r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); la += r & 1 ? ~(r >> 1) : r >> 1;
    sh = 0; r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lo += r & 1 ? ~(r >> 1) : r >> 1;
    o.push([la / 1e5, lo / 1e5]);
  }
  return o;
}
let MD = null, mdP = null;
// Téléchargement avec progression réelle (octets reçus) : utile sur un réseau lent
const mapProg = n => { const t = `Chargement de la carte : ${Math.round(n / 1024)} Ko sur 475 Ko`; $$('.mapload').forEach(e => { e.textContent = t; }); };
async function fetchMap() {
  const r = await fetch('map.json'); if (!r.ok) throw new Error('map');
  if (!r.body || !r.body.getReader) return r.json();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; mapProg(n); }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  $$('.mapload').forEach(e => { e.textContent = 'Carte reçue : préparation de l’affichage…'; });
  return JSON.parse(new TextDecoder().decode(all));
}
function mapData() {
  if (MD) return Promise.resolve(MD);
  if (!mdP) mdP = fetchMap().then(j => {
    const P = a => a.map(p => p.map(decPoly)), Lx = a => (a || []).map(decPoly);
    MD = {land: P(j.land), green: P(j.green), water: P(j.water), river: Lx(j.river), roads: Object.fromEntries(Object.entries(j.roads).map(([k, v]) => [k, Lx(v)])),
      metro: Object.entries(j.metro).map(([n, m]) => ({n: +n, c: m.c || '#8A9BB0', l: Lx(m.l)})).sort((a, b) => a.n - b.n), st: j.st};
    return MD;
  }).catch(e => { mdP = null; throw e; });
  return mdP;
}
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (!loadLeaflet.p) loadLeaflet.p = new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAF.css[0]; l.integrity = LEAF.css[1]; l.crossOrigin = 'anonymous'; document.head.append(l);
    const s = document.createElement('script'); s.src = LEAF.js[0]; s.integrity = LEAF.js[1]; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = () => { s.remove(); loadLeaflet.p = null; rej(new Error('leaflet')); }; document.head.append(s);
  });
  return loadLeaflet.p;
}

/* Points affichés : repères, insolite, vues, lieux, adresses */
const MAPF = [['addr', 'Adresses'], ['pause', 'Pauses'], ['insolite', 'Insolite'], ['vues', 'Vues et lever'], ['ville', 'Ville'], ['rep', 'Repères'], ['metro', 'Stations']];
const mapOn = {addr: true, pause: true, insolite: true, vues: true, ville: true, rep: true, metro: true};
const PRI = {rep: 0, insolite: 1, vues: 1, pause: 2, ville: 2, addr: 3};
const QTXT = {e: 'Exacte : bâtiment trouvé dans OpenStreetMap', r: 'Approximative : milieu de la rue', p: 'Approximative : repère proche', s: 'Approximative : station de métro'};
let POIS = null;
function pois() {
  if (POIS) return POIS;
  const L0 = [], add = (k, id, ll, n, zh, sub, q, qn, lb) => { if (ll) L0.push({k, id, ll, n, zh, sub, q, qn, lb: lb || n.replace(/^Livraison par drone — /, 'Drone · ').replace(/\s*[(（].*$/, ''), pr: PRI[k] + (q && q !== 'e' ? .5 : 0)}); };
  add('rep', 'rep:air', [22.62639, 113.80897], 'Aéroport T3, station Airport', '机场', 'Ligne 11 · zone de repos : GTC niveau 1', '', '', 'Aéroport T3');
  if (ACL.rp && PRIV.hostel?.ll) add('rep', 'rep:hostel', PRIV.hostel.ll, PRIV.hostel.n || 'Hébergement', '红山', 'Lignes 4 et 6', 's', 'station Hongshan ; adresse exacte dans la réservation', 'Auberge');
  INSOLITE.forEach(x => add('insolite', 'ins:' + x.id, x.ll, x.n, x.zh, x.when, '', '', x.s));
  VUES.forEach(v => add('vues', 'view:' + v.id, v.ll, v.n, v.zh, v.when, '', '', v.s));
  PLACES.forEach((p, i) => add('ville', 'place:' + i, p.ll, p.n, p.zh, p.best));
  PAUSES.forEach(x => add('pause', 'pause:' + x.id, x.ll, x.n, x.zh, `${x.h} · ${x.c}`, x.ap ? 'a' : '', x.ap ? 'position approximative' : '', 'Pause · ' + x.n.split(/[,(]/)[0].trim()));
  SHOPS.forEach(s => add('addr', 'shop:' + s.id, s.ll, s.n, s.zh.split('（')[0], zoneOf(s.z).n + ' · ' + s.cat.map(catShort).join(', '), s.q, s.qn));
  return POIS = L0;
}
function groups() {
  const G = new Map();
  for (const p of pois()) { if (!mapOn[p.k]) continue; const key = p.ll[0].toFixed(4) + ',' + p.ll[1].toFixed(4); if (!G.has(key)) G.set(key, []); G.get(key).push(p); }
  return [...G.values()].map(a => a.sort((x, y) => x.pr - y.pr));
}
const popHTML = g => `<div class="pp">${g.map((p, i) => `${i ? '<hr style="border:0;border-top:1px solid var(--line);margin:10px 0">' : ''}<b>${esc(p.n)}</b>${p.zh ? `<div class="small muted">${esc(p.zh)}</div>` : ''}${p.sub ? `<div class="small" style="margin-top:2px">${esc(p.sub)}</div>` : ''}${p.q && p.q !== 'e' ? `<div class="small muted" style="margin-top:2px">Position approximative${p.qn ? ' : ' + esc(p.qn) : ''}</div>` : ''}${p.id.startsWith('shop:') ? `<div class="ppb"><button class="btn sm" data-fiche="${esc(p.id.slice(5))}">Fiche</button></div>` : ''}`).join('')}<div class="ppb">${mapLinks(g[0].ll, g[0].zh || g[0].n)}</div></div>`;
const stPop = s => `<div class="pp"><b>${esc(s[2])}</b><div class="small muted">${esc(s[3] || '')} · station de métro</div><div>${s[4].map(n => { const m = MD.metro.find(x => x.n === n), c = m ? m.c : '#8A9BB0'; return `<span class="ln" style="background:${c};color:${inkOn(c)}">${n}</span>`; }).join('')}</div><div class="ppb">${mapLinks([s[0], s[1]], s[2] + '地铁站')}</div></div>`;

let LM = null, LB = {}, mkLayer = null, stLayer = null, stLbl = null, meLayer = null, mkList = [], mapFocus = null;
const RW = {m: [1.4, 2, 2.6, 3.4, 5, 7, 9], p: [.8, 1.1, 1.6, 2.4, 3.6, 5, 7], s: [0, .7, 1, 1.6, 2.6, 3.6, 5], t: [0, 0, 0, 1, 1.6, 2.4, 3.4]};
function mapStyle() {
  if (!LM) return;
  const C = MAPC[theme()], z = LM.getZoom(), i = Math.max(0, Math.min(6, Math.round(z) - 11));
  let re = false;
  LB.mask.setStyle({fillColor: C.out}); LB.land.setStyle({fillColor: C.land}); LB.green.setStyle({fillColor: C.green}); LB.water.setStyle({fillColor: C.water}); LB.river.setStyle({color: C.river, weight: z >= 14 ? 3 : 1.5});
  for (const k of ['t', 's', 'p', 'm']) {
    const w = RW[k][i];
    if (w) { LB[k].setStyle({color: C[k], weight: w}); if (!LM.hasLayer(LB[k])) { LB[k].addTo(LM); re = true; } }
    else if (LM.hasLayer(LB[k])) LM.removeLayer(LB[k]);
  }
  const mw = z <= 11 ? 2 : z <= 13 ? 3 : 4.5;
  if (!LM.hasLayer(LB.cas)) { LB.cas.addTo(LM); LB.lines.forEach(l => l.addTo(LM)); re = true; }
  LB.cas.setStyle({color: C.cas, weight: mw + 2.5}); LB.lines.forEach((l, j) => l.setStyle({color: lineCol(MD.metro[j].c), weight: mw}));
  const showSt = mapOn.metro && z >= 12;
  if (showSt && !LM.hasLayer(stLayer)) { stLayer.addTo(LM); re = true; } else if (!showSt && LM.hasLayer(stLayer)) LM.removeLayer(stLayer);
  if (showSt) { const r = z <= 13 ? 3 : z <= 15 ? 4.5 : 6; stLayer.eachLayer(c => { c.setStyle({color: C.stS, fillColor: C.stF}); c.setRadius(r); }); }
  if (re) { ['river', 't', 's', 'p', 'm', 'mask', 'cas'].forEach(k => { if (LM.hasLayer(LB[k])) LB[k].bringToFront(); }); LB.lines.forEach(l => l.bringToFront()); if (LM.hasLayer(stLayer)) stLayer.eachLayer(c => c.bringToFront()); }
}
function drawMarkers() {
  if (!LM) return;
  mkLayer.clearLayers(); mkList = [];
  for (const g of groups()) {
    const p = g[0], more = g.length > 1 ? ` +${g.length - 1}` : '';
    const m = L.marker(p.ll, {icon: L.divIcon({className: '', iconSize: [0, 0], html: `<span class="mk nl k-${p.k}${p.q && p.q !== 'e' ? ' ap' : ''}${p.k === 'rep' ? ' big' : ''}"><i></i><b>${esc(p.lb)}${more}</b></span>`}), title: g.map(x => x.n).join(' · '), keyboard: true, riseOnHover: true});
    m.pr = p.pr; m.g = g; m.bindPopup(() => popHTML(g), {maxWidth: 280, autoPanPadding: [24, 72]});
    mkLayer.addLayer(m); mkList.push(m);
  }
  relabel();
}
// Étiquettes sans chevauchement : points et contrôles d’abord, puis repères, insolite, lieux, adresses, stations
let lblT = 0;
const ovl = (a, o) => a[0] < o[2] && a[2] > o[0] && a[1] < o[3] && a[3] > o[1];
function relabel() {
  clearTimeout(lblT);
  lblT = setTimeout(() => {
    if (!LM || !$('#v-carte').classList.contains('on')) return;
    const b = LM.getBounds(), z = LM.getZoom(), sz = LM.getSize(), cr = LM.getContainer().getBoundingClientRect();
    const obs = $$('.leaflet-control', LM.getContainer()).map(c => { const r = c.getBoundingClientRect(); return [r.left - cr.left - 4, r.top - cr.top - 4, r.right - cr.left + 4, r.bottom - cr.top + 4]; });
    stLbl.clearLayers();
    const sl = [];
    if (z >= 15 && mapOn.metro) for (const s of MD.st) if (b.contains([s[0], s[1]])) {
      const m = L.marker([s[0], s[1]], {icon: L.divIcon({className: '', iconSize: [0, 0], html: `<span class="mk st"><b>${esc(s[3] || '')} <span lang="zh">${esc(s[2])}</span></b></span>`}), interactive: false, keyboard: false});
      m.pr = 9; m.lw = (s[3] || '').length * 6.6 + s[2].length * 12 + 8; stLbl.addLayer(m); sl.push(m);
    }
    const inV = new Set(mkList.filter(m => b.contains(m.getLatLng())));
    for (const m of mkList) if (!inV.has(m)) m.getElement()?.firstElementChild.classList.add('nl');
    const vis = [...inV].concat(sl).sort((x, y) => x.pr - y.pr);
    const pts = new Map(vis.map(m => [m, LM.latLngToContainerPoint(m.getLatLng())]));
    for (const m of vis) if (m.pr < 9) { const p = pts.get(m); obs.push([p.x - 9, p.y - 9, p.x + 9, p.y + 9, m]); }
    for (const m of vis) {
      const el = m.getElement(); if (!el) continue;
      const mk = el.firstElementChild, p = pts.get(m);
      if (m.lw === undefined) { mk.classList.remove('nl', 'lft'); m.lw = mk.lastElementChild.offsetWidth || 80; }
      const dx = m.pr === 9 ? 4 : 11, R = [p.x + dx, p.y - 10, p.x + dx + m.lw + 4, p.y + 10], Lb = [p.x - dx - m.lw - 4, p.y - 10, p.x - dx, p.y + 10];
      const fits = r => r[0] >= 2 && r[2] <= sz.x - 2 && r[1] >= 2 && r[3] <= sz.y - 2 && !obs.some(o => o[4] !== m && ovl(r, o));
      const can = z >= 12 || m.pr < 1;
      const box = !can ? null : fits(R) ? R : fits(Lb) ? Lb : null;
      mk.classList.toggle('nl', !box); mk.classList.toggle('lft', box === Lb);
      if (box) obs.push(box);
    }
  }, 50);
}
function locate() {
  if (!navigator.geolocation) return toast('Localisation indisponible');
  toast('Recherche de ta position…');
  navigator.geolocation.getCurrentPosition(p => {
    const ll = [p.coords.latitude, p.coords.longitude];
    meLayer.clearLayers();
    L.circle(ll, {radius: p.coords.accuracy, color: '#1A73E8', weight: 1, fillOpacity: .12, interactive: false}).addTo(meLayer);
    L.marker(ll, {icon: L.divIcon({className: '', iconSize: [0, 0], html: '<div class="me" style="transform:translate(-50%,-50%)"></div>'}), interactive: false, keyboard: false}).addTo(meLayer);
    if (L.latLngBounds(MAPB).contains(ll)) LM.setView(ll, Math.max(LM.getZoom(), 15)); else toast('Tu es hors de la carte : elle couvre Shenzhen seulement');
  }, e => toast(e.code === 1 ? 'Localisation refusée par le téléphone' : 'Position introuvable'), {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
}
const fitAll = () => LM.fitBounds([[22.49, 113.8], [22.64, 114.14]]);
async function initMap() {
  if (LM) return;
  await Promise.all([loadLeaflet(), mapData()]);
  if (LM) return;
  $('#lmap').innerHTML = '';
  const C = MAPC[theme()], R = L.canvas({padding: .35, tolerance: 8});
  LM = L.map('lmap', {preferCanvas: true, renderer: R, zoomControl: false, attributionControl: false, minZoom: 10, maxZoom: 17, zoomSnap: .25, zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches, maxBounds: [[22.38, 113.62], [22.78, 114.36]], maxBoundsViscosity: .7, bounceAtZoomLimits: false});
  const poly = (d, col) => L.polygon(d, {renderer: R, stroke: false, fillColor: col, fillOpacity: 1, interactive: false, smoothFactor: 1.5});
  const line = (d, col, w) => L.polyline(d, {renderer: R, color: col, weight: w, opacity: 1, interactive: false, smoothFactor: 1.2});
  LB.mask = L.polygon([[[21.4, 112.6], [21.4, 115.4], [23.8, 115.4], [23.8, 112.6]], [[MAPB[0][0], MAPB[0][1]], [MAPB[0][0], MAPB[1][1]], [MAPB[1][0], MAPB[1][1]], [MAPB[1][0], MAPB[0][1]]]], {renderer: R, stroke: false, fillColor: C.out, fillOpacity: 1, interactive: false});
  LB.land = poly(MD.land, C.land).addTo(LM); LB.green = poly(MD.green, C.green).addTo(LM); LB.water = poly(MD.water, C.water).addTo(LM); LB.river = line(MD.river, C.river, 1.5).addTo(LM);
  for (const k of ['t', 's', 'p', 'm']) LB[k] = line(MD.roads[k] || [], C[k], 1);
  LB.cas = line(MD.metro.flatMap(m => m.l), C.cas, 5);
  LB.lines = MD.metro.map(m => line(m.l, lineCol(m.c), 3));
  stLayer = L.layerGroup(MD.st.map(s => L.circleMarker([s[0], s[1]], {renderer: R, radius: 3.5, weight: 1.5, color: C.stS, fillColor: C.stF, fillOpacity: 1}).bindPopup(() => stPop(s), {maxWidth: 260})));
  LB.mask.addTo(LM);
  mkLayer = L.layerGroup().addTo(LM); stLbl = L.layerGroup().addTo(LM); meLayer = L.layerGroup().addTo(LM);
  L.control.zoom({position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer'}).addTo(LM);
  new (L.Control.extend({options: {position: 'topright'}, onAdd() {
    const d = L.DomUtil.create('div', 'leaflet-bar');
    d.innerHTML = `<button type="button" aria-label="Ma position" title="Ma position">${ic('locate', 22)}</button><button type="button" aria-label="Voir tout Shenzhen" title="Voir tout Shenzhen">${ic('fit', 22)}</button>`;
    L.DomEvent.disableClickPropagation(d); d.children[0].onclick = locate; d.children[1].onclick = fitAll; return d;
  }}))().addTo(LM);
  L.control.attribution({position: 'bottomleft', prefix: false}).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL) · Protomaps · Leaflet').addTo(LM);
  LM.setView([22.565, 114.03], Math.min(13, Math.max(LM.getBoundsZoom([[22.5, 113.935], [22.63, 114.125]]), LM.getBoundsZoom(MAPB, true))));
  LM.on('zoomend', mapStyle); LM.on('moveend', relabel);
  mapStyle(); drawMarkers();
}
function mapChips() {
  const n = k => k === 'metro' ? (MD ? MD.st.length : '') : pois().filter(p => p.k === k).length;
  $('#mapf').innerHTML = MAPF.map(([k, l]) => `<button aria-pressed="${!!mapOn[k]}" data-k="${k}"><span class="k-${k}" aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-inline-end:6px;${k === 'metro' ? 'background:var(--bg);border:2px solid var(--ink)' : 'background:var(--c)'}"></span>${l} <span class="muted">${n(k)}</span></button>`).join('');
}
$('#mapf').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; mapOn[k] = !mapOn[k]; mapChips(); if (k === 'metro') { mapStyle(); relabel(); } else drawMarkers(); };
function sizeMap() {
  const el = $('#lmap'), tabs = $('#tabs'), tb = getComputedStyle(tabs).display === 'none' ? 0 : tabs.offsetHeight;
  const bottom = getComputedStyle(tabs).display === 'none' ? innerHeight : tabs.getBoundingClientRect().top - 8;
  el.style.height = Math.max(300, bottom - el.getBoundingClientRect().top) + 'px';
}
addEventListener('resize', () => { if ($('#v-carte').classList.contains('on')) { sizeMap(); LM?.invalidateSize(); relabel(); } });
function showOnMap(id) { mapFocus = id; if (sheet.classList.contains('on')) closeSheet(); if (location.hash === '#carte') RENDER.carte(); else location.hash = 'carte'; }
function doFocus(id) {
  const p = pois().find(x => x.id === id); if (!p) return;
  if (!mapOn[p.k]) { mapOn[p.k] = true; mapChips(); drawMarkers(); }
  LM.setView(p.ll, 16, {animate: false});
  const m = mkList.find(x => x.g.some(y => y.id === id));
  if (m) setTimeout(() => m.openPopup(), 80);
}
RENDER.carte = async () => {
  mapChips(); sizeMap();
  if (!LM) $('#lmap').innerHTML = '<div class="empty mapload" style="padding-top:30vh">Chargement de la carte…</div>';
  const sh = SHOPS.filter(s => s.ll), ex = sh.filter(s => s.q === 'e').length;
  $('#mapleg').innerHTML = `<span><i class="k-addr" style="--c:var(--blue)"></i>Point plein : position exacte</span><span><i class="ap"></i>Point creux : position approximative</span><span><span style="display:inline-block;width:18px;height:4px;border-radius:2px;background:#DC241F"></span>Lignes de métro, couleurs officielles</span>`;
  $('#mapnote').textContent = `Fond © OpenStreetMap (ODbL), extrait Protomaps du 14/12/2026, enregistré dans l’app : la carte marche en mode avion. Adresses : ${ex} exactes, ${sh.length - ex} approximatives, ${SHOPS.length - sh.length} sans position (Huameijia, Robot 6S). Itinéraire détaillé : Apple Plans ou Amap, en ligne.`;
  try { await initMap(); }
  catch { $('#lmap').innerHTML = '<div class="empty">Carte indisponible. Ouvre l’app une fois en ligne : elle sera ensuite enregistrée pour le mode avion.</div>'; return; }
  LM.invalidateSize({pan: false});
  if (mapFocus) { doFocus(mapFocus); mapFocus = null; }
  relabel();
};

/* Aperçu statique sur Home : vraie géographie dessinée une fois sur un canvas */
const PV = [[22.62639, 113.80897, 'Aéroport', 'rep'], [22.62461, 114.01843, 'Auberge', 'rep'], [22.54739, 114.08154, 'Huaqiangbei', 'addr'], [22.55613, 114.05432, 'Lianhuashan', 'vues'], [22.50238, 113.948, 'Sunrise Theater', 'vues'], [22.57773, 114.11924, 'Shuibei', 'addr'], [22.54843, 113.88031, 'Happy Harbour', 'insolite']];
let pvKey = '';
async function previewMap(force) {
  const a = $('#minimap');
  if (!a || !$('#v-home').classList.contains('on') || !a.clientWidth) return;
  const key = theme() + a.clientWidth + 'x' + a.clientHeight + ACL.rp; if (!force && pvKey === key) return;
  let D; try { D = await mapData(); } catch { a.innerHTML = '<span class="msg">La carte s’affichera après une première ouverture en ligne.</span>'; return; }
  pvKey = key;
  const W = a.clientWidth, H = a.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (!a.querySelector('canvas')) a.innerHTML = '<canvas aria-hidden="true"></canvas><span class="btn sm go">Explorer la carte</span>';
  const cv = a.querySelector('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const C = MAPC[theme()], my = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
  const w0 = 113.8, e0 = 114.14, s0 = 22.48, n0 = 22.65, k = Math.min(W / (e0 - w0), H / (my(n0) - my(s0))), cx = (w0 + e0) / 2, cy = (my(n0) + my(s0)) / 2;
  const X = lo => W / 2 + (lo - cx) * k, Y = la => H / 2 - (my(la) - cy) * k;
  x.fillStyle = C.water; x.fillRect(0, 0, W, H);
  const fill = (arr, col) => { x.fillStyle = col; x.beginPath(); for (const p of arr) for (const r of p) { r.forEach(([la, lo], i) => i ? x.lineTo(X(lo), Y(la)) : x.moveTo(X(lo), Y(la))); x.closePath(); } x.fill('evenodd'); };
  const strk = (arr, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = x.lineCap = 'round'; x.beginPath(); for (const l of arr) l.forEach(([la, lo], i) => i ? x.lineTo(X(lo), Y(la)) : x.moveTo(X(lo), Y(la))); x.stroke(); };
  fill(D.land, C.land); fill(D.green, C.green); fill(D.water, C.water);
  strk(D.roads.p || [], C.p, .5); strk(D.roads.m || [], C.m, .9);
  for (const m of D.metro) strk(m.l, lineCol(m.c), 1.4);
  x.font = '600 12px -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Segoe UI",Roboto,sans-serif'; x.textBaseline = 'middle';
  const go = a.querySelector('.go'), placed = go ? [[W - 14 - go.offsetWidth, H - 14 - go.offsetHeight, W, H]] : [], P = PV.filter(p => p[2] !== 'Auberge' || ACL.rp).map(([la, lo, n, kd]) => ({px: X(lo), py: Y(la), n, kd}));
  for (const p of P) { x.beginPath(); x.arc(p.px, p.py, 4.5, 0, 6.3); x.fillStyle = C[p.kd]; x.fill(); x.lineWidth = 2; x.strokeStyle = C.halo; x.stroke(); placed.push([p.px - 6, p.py - 6, p.px + 6, p.py + 6]); }
  for (const p of P) {
    const w = x.measureText(p.n).width, cand = [[p.px + 8, p.py], [p.px - 8 - w, p.py], [p.px - w / 2, p.py - 15], [p.px - w / 2, p.py + 15]];
    for (const [lx, ly] of cand) {
      const bx = [lx - 2, ly - 8, lx + w + 2, ly + 8];
      if (bx[0] < 2 || bx[2] > W - 2 || bx[1] < 2 || bx[3] > H - 2 || placed.some(o => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1])) continue;
      x.lineWidth = 3; x.strokeStyle = C.halo; x.strokeText(p.n, lx, ly); x.fillStyle = C.ink; x.fillText(p.n, lx, ly); placed.push(bx); break;
    }
  }
}
const pvIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) previewMap(); }, {rootMargin: '300px'}) : null;
if (pvIO) pvIO.observe($('#minimap')); else setTimeout(previewMap, 800);
document.addEventListener('szcc-theme', () => { mapStyle(); previewMap(true); });
addEventListener('resize', () => { clearTimeout(previewMap.t); previewMap.t = setTimeout(previewMap, 250); });

/* ---------- HOME ---------- */
function countdown() {
  const el = $('#cd'); if (!el) return;
  const now = Date.now(), a = new Date(TRIP.arrival), b = new Date(TRIP.back);
  if (now < a) { let s = Math.floor((a - now) / 1000); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    el.innerHTML = `<div><b>${d}</b><span>jours</span></div><div><b>${String(h).padStart(2, '0')}</b><span>heures</span></div><div><b>${String(m).padStart(2, '0')}</b><span>min avant l’atterrissage</span></div>`; }
  else if (now < b) el.innerHTML = `<div><b>Jour ${Math.min(4, Math.floor((now - a) / 864e5) + 1)}</b><span>sur place</span></div>`;
  else el.innerHTML = '<div><b>Voyage terminé</b><span>Pense à exporter ton carnet</span></div>';
}
setInterval(() => { if (!document.hidden && $('#v-home').classList.contains('on')) countdown(); }, 60000);
RENDER.home = () => {
  { const h = hostelInfo(); $('#takeme').hidden = !h; if (h) { $('#takeme .ti').innerHTML = ic('home2', 22); $('#takemesub').textContent = h.metro || 'Adresse en chinois pour le taxi, métro le plus proche'; } }
  const own2 = MODE === 'own' && S.carnet && !S.carnet.ref;
  $('#v-home .hero h1').textContent = own2 ? S.carnet.city : 'Shenzhen';
  $('#v-home .hero .dates').textContent = own2 ? `${fmtD(S.carnet.start)} → ${fmtD(S.carnet.end)} · ${S.carnet.title}` : `Ven. 18 → lun. 21 décembre 2026 · ${CL.admin ? 'solo · ' : ''}tout marche en mode avion`;
  countdown();
  const sp = engagedEUR() + spentEUR(), tot = S.budget.total, rem = tot ? tot - sp : null;
  const f = flat(), now = Date.now(), nx = f.find(i => i.ts > now), cur = [...f].reverse().find(i => i.ts <= now && now < new Date(TRIP.back));
  const nSc = ACL.scout ? S.products.length : pubN('products'), nSu = ACL.suppliers ? S.suppliers.length : pubN('suppliers'), money = ACL.edit || ACL.rp;
  $('#kpis').innerHTML = (money ? `
   <div class="kpi"><small>Dépensé</small><b>${fmt(sp)} €</b><span class="sub">${fmt(toCNY(sp), 0)} ¥ · dont ${fmt(engagedEUR())} € engagés</span>${tot ? `<div class="bar"><i style="width:${Math.min(100, sp / tot * 100)}%"></i></div>` : ''}</div>
   <div class="kpi"><small>Reste</small>${tot ? `<b style="color:${rem < 0 ? 'var(--accent)' : 'inherit'}">${fmt(rem)} €</b><span class="sub">${fmt(toCNY(rem), 0)} ¥ · ${daysLeft() ? fmt(rem / daysLeft(), 0) + ' €/jour' : ''}</span>` : ACL.edit ? `<b>—</b><a href="#budget" class="sub" style="color:var(--accent)">Définir mon budget</a>` : '<b>—</b><span class="sub">Budget non défini</span>'}</div>`
   : `<div class="kpi"><small>Programme</small><b>${S.days.reduce((n, d) => n + d.items.length, 0)}</b><span class="sub">étapes sur ${S.days.length} jours</span></div>
   <div class="kpi"><small>Adresses</small><b>${addrAll().length}</b><span class="sub">loisirs, food, soirée</span></div>`) + `
   <div class="kpi"><small>Taux</small><b>${fmt(S.budget.rate, 2)} ¥</b><span class="sub">pour 1 € · ${ago(S.budget.rateAt)}</span></div>
   <a class="kpi" href="#scout" style="text-decoration:none;color:inherit"><small>Scout ${ACL.scout ? '' : ic('lock', 12)}</small><b>${nSc ?? '—'}</b><span class="sub">produits · ${nSu ?? '—'} vendeurs</span></a>`;
  const done = INSOLITE.filter(x => S.done[x.id]).length;
  $('#feat').innerHTML = [
    ['carte', 'pri', 'Carte hors ligne', `${MD ? MD.metro.length : 16} lignes de métro, ${MD ? MD.st.length : 273} stations, ${pois().length} lieux`],
    ['calendrier', '', 'Calendrier', nx ? `${nx.at} · ${nx.lk ? nx.k : nx.k}` : 'Le voyage jour par jour'],
    ['adresses', '', 'Adresses', `${addrAll().length} lieux rangés par quartier`],
    ['insolite', '', 'À ne pas manquer', `${SUN.length && !own2 ? 'Lever ven. et sam. à 06:58 · ' : ''}${done} sur ${INSOLITE.length} faits`]
  ].map(([k, c, t, d]) => `<a href="#${k}" class="${c}"><span class="ic">${ic(k, 22)}</span><b>${t}</b><span>${esc(d)}</span></a>`).join('');
  const nxDay = nx && S.days.find(d => d.d === nx.d), mins = nx ? Math.round((nx.ts - now) / 6e4) : 0, inT = mins < 60 ? `dans ${mins} min` : mins < 1440 ? `dans ${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}` : '';
  $('#nowcard').innerHTML = nx ? `<small>${cur ? `En cours : ${esc(cur.lk ? cur.k : cur.k)} · ensuite` : 'Prochaine étape'} · ${esc(nx.day)} · ${esc(nx.at)}${inT ? ' · ' + inT : ''}</small><h3>${esc(nx.k)}</h3>${nx.tr ? `<p class="trn">${ic('route', 14)} ${esc(nx.tr)}</p>` : ''}<p>${esc(nx.n || '')}</p>${nxDay?.last && nx.d === szDate() ? `<p class="small" style="margin-top:6px">${ic('metro', 14)} ${esc(nxDay.last)}</p>` : ''}` : '<small>Programme</small><h3>Aucune étape à venir</h3>';
  const w = S.weather;
  $('#wx').innerHTML = w ? `<small class="muted">Météo Shenzhen · ${ago(w.at)}</small><div style="display:flex;align-items:baseline;gap:10px;margin:6px 0"><span class="big" style="font-size:44px">${Math.round(w.t)}°</span><span>${WX(w.code)}</span></div>
     <div class="wx">${w.daily.map(d => `<div style="text-align:center;flex:none"><div class="small muted">${new Date(d.d + 'T12:00:00Z').toLocaleDateString('fr-FR', {weekday: 'short'})}</div><b>${Math.round(d.max)}°</b><div class="small muted">${Math.round(d.min)}°</div></div>`).join('')}</div>
     ${navigator.onLine ? '' : '<p class="small muted" style="margin-top:8px">Hors ligne : dernière valeur enregistrée.</p>'}`
    : `<small class="muted">Météo</small><p style="margin-top:8px">${navigator.onLine ? (S.settings.eco ? 'Mode économie : actualise à la main.' : 'Chargement…') : 'Disponible quand Internet revient.'}</p>`;
  $('#wx').insertAdjacentHTML('beforeend', navigator.onLine ? '<button class="btn sm ghost" id="wxr" style="margin-top:10px">Actualiser météo et taux</button>' : '');
  $('#wxr')?.addEventListener('click', () => sync(true));
  const td = szDate(), day = S.days.find(d => d.d === td);
  const show = day || S.days[0];
  $('#todayh').textContent = day ? `Today · ${day.t}` : `Today · aperçu du ${show.t.toLowerCase()}`;
  $('#today').innerHTML = show.items.map(i => { const ts = atTime(show.d, i.at || '00:00'); const st = ts < now ? (nx && nx.id === i.id ? 'cur' : 'done') : (nx && nx.id === i.id ? 'cur' : ''); return `<div class="it ${st}"><div class="h"><time>${esc(i.at)}</time><span>${esc(i.k)}</span></div>${i.n ? `<div class="small muted">${esc(i.n)}</div>` : ''}</div>`; }).join('');
  $('#bookings').innerHTML = TRIP.bookings.map(b => `<div class="row"><div class="grow"><span class="tag ${b.s === 'ok' ? 'ok' : 'warn'}">${b.s === 'ok' ? 'OK' : 'À vérifier'}</span><div style="margin-top:6px"><b>${esc(b.k)}</b> · ${esc(b.v)}</div><div class="small muted">${esc(b.n)}</div></div></div>`).join('');
  renderSunHome(); previewMap();
};

/* ---------- À NE PAS MANQUER : soleil, points de vue, insolite ---------- */
const sunOf = d => SUN.find(x => x.d === d);
function renderSunHome() {
  const done = INSOLITE.filter(x => S.done[x.id]).length, next = INSOLITE.filter(x => !S.done[x.id]).slice(0, 3);
  $('#hsun').innerHTML = `<a class="card now" href="#insolite" style="text-decoration:none"><small>Lever du soleil · aube 25 min avant</small><div class="sunl">${SUNPLANS.map(p => { const s = sunOf(p.d); return `<div><b>${s.rise}</b><span>${esc(s.t)} · ${esc(p.id === 'ven' ? 'Sunrise Theater, en arrivant' : 'sommet de Lianhuashan')}</span><span>${p.id === 'ven' ? 'Métro L11 à 05:36' : 'Métro L4 à 06:14'}</span></div>`; }).join('')}</div></a>
   <div class="card"><small class="muted">Insolite · ${done} sur ${INSOLITE.length} faits</small><div class="bar"><i style="width:${done / INSOLITE.length * 100}%"></i></div><div style="display:grid;gap:10px;margin-top:12px">${next.length ? next.map(x => `<a href="#insolite" style="text-decoration:none"><b>${esc(x.n)}</b><br><span class="small muted">${esc(x.when)}</span></a>`).join('') : '<p>Tout est fait. Bravo.</p>'}</div></div>`;
}
RENDER.insolite = () => {
  $('#suntab').innerHTML = `<div class="sun">${SUN.map(s => `<div><small>${esc(s.t)} · ${esc(s.spot)}</small><b>${s.rise}</b><small>lever · aube ${s.dawn}</small><small>coucher ${s.set}</small></div>`).join('')}</div>
   <p class="small muted" style="margin-top:8px">Le soleil se lève à l’est-sud-est (≈ 115°), au-dessus de Hong Kong. Collines et nuages retardent son apparition de quelques minutes : regarde la météo la veille.</p>`;
  $('#sunplans').innerHTML = SUNPLANS.map(p => `<div class="card"><h3>${esc(p.t)}</h3><p class="small muted" style="margin-top:4px">${esc(p.spot)}</p><div style="margin-top:8px">${conf(p.c)}</div>
    <ol class="plan">${p.steps.map(([t, x]) => `<li class="${/^Lever du soleil/.test(x) ? 'hl' : ''}"><time>${t}</time><span>${esc(x)}</span></li>`).join('')}</ol>
    <p class="small" style="margin-top:8px">${esc(p.note)}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-onmap="view:${p.id === 'ven' ? 'v-sun' : 'v-lian'}">${ic('pin', 16)} Sur la carte</button><a class="btn sm ghost" href="#itinerary" data-day="${p.d}">Dans le programme</a></div>
    <div class="small" style="margin-top:10px">${p.src.map(srcLink).join(' · ')}</div></div>`).join('');
  $('#views').innerHTML = VUES.map(v => { const free = /^Gratuit/.test(v.cost); return `<div class="row"><div class="grow"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><b>${esc(v.n)}</b><br><span class="small muted">${esc(v.zh)}</span></div><span class="tag ${free ? 'ok' : 'red'}">${free ? 'Gratuit' : 'Payant'}</span></div>
    <dl class="dl small" style="margin-top:10px"><dt>Moment</dt><dd>${esc(v.when)}</dd><dt>Horaires</dt><dd>${esc(v.h)}</dd><dt>Métro</dt><dd>${esc(v.m)}</dd><dt>Prix</dt><dd>${esc(v.cost)}</dd><dt>Conseil</dt><dd>${esc(v.tip)}</dd><dt>Fiabilité</dt><dd>${conf(v.c)} ${srcLink(v.src)}</dd></dl>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-onmap="view:${v.id}">${ic('pin', 16)} Sur la carte</button>${mapLinks(v.ll, v.zh.split(' · ')[0])}</div></div></div>`; }).join('');
  const done = INSOLITE.filter(x => S.done[x.id]).length;
  $('#insocount').textContent = `${done} sur ${INSOLITE.length} faits · coche au fur et à mesure`;
  $('#inso').innerHTML = INSOLITE.map(x => `<div class="todo ${S.done[x.id] ? 'done' : ''}"><label><input type="checkbox" class="chk" data-done="${x.id}" ${S.done[x.id] ? 'checked' : ''} aria-label="Fait : ${esc(x.n)}"></label>
    <div><b class="tt">${esc(x.n)}</b> <span class="small muted" lang="zh">${esc(x.zh)}</span>
    <div class="small" style="margin-top:4px"><b>${esc(x.when)}</b> · ${esc(x.cost)}</div><div class="small muted">${esc(x.where)}</div>${x.tip ? `<div class="small" style="margin-top:4px">${esc(x.tip)}</div>` : ''}
    <div class="acts" style="align-items:center"><button class="btn sm" data-onmap="ins:${x.id}">${ic('pin', 16)} Sur la carte</button>${conf(x.c)}</div><div style="margin-top:4px">${srcLink(x.src)}</div></div></div>`).join('');
};
$('#inso').addEventListener('change', e => {
  const c = e.target.closest('[data-done]'); if (!c) return; const id = c.dataset.done;
  if (c.checked) S.done[id] = Date.now(); else delete S.done[id];
  save('done'); RENDER.insolite(); $(`[data-done="${id}"]`)?.focus();
});

/* ---------- EXPLORE ---------- */
let exTab = 'addr', cityF = 'all', dirMode = 'zone', dirCat = 'Toutes';
const catShort = k => (CATS.find(c => c.k === k) || {s: k}).s;
const zoneOf = id => ZONES.find(z => z.id === id);
$('#exseg').onclick = e => { const b = e.target.closest('button'); if (!b) return; exTab = b.dataset.x; $$('#exseg button').forEach(x => x.classList.toggle('on', x === b)); ['addr', 'city', 'move'].forEach(k => $('#ex-' + k).hidden = k !== exTab); RENDER.explore(); };
$('#cityf').onclick = e => { const b = e.target.closest('button'); if (!b) return; cityF = b.dataset.f; $$('#cityf button').forEach(x => x.classList.toggle('on', x === b)); RENDER.explore(); };
$('#dirmode').onclick = e => { const b = e.target.closest('button'); if (!b) return; dirMode = b.dataset.m; $$('#dirmode button').forEach(x => x.classList.toggle('on', x === b)); RENDER.explore(); };
$('#dircat').onclick = e => { const b = e.target.closest('button'); if (!b) return; dirCat = b.dataset.c; RENDER.explore(); };
function goCat(k) { dirCat = k; exTab = 'addr'; location.hash = 'explore'; $$('#exseg button').forEach(x => x.classList.toggle('on', x.dataset.x === 'addr')); ['addr', 'city', 'move'].forEach(z => $('#ex-' + z).hidden = z !== 'addr'); RENDER.explore(); }
const shopRow = (s, i) => `<button class="shop" data-s="${s.id}"><span class="pin ${s.c === 'confirmé' ? '' : 'r'}" style="margin-top:2px" aria-hidden="true">${i + 1}</span><span><b>${esc(s.n)}</b><br><span class="small muted">${esc(s.zh)}</span><br><span class="small">${esc(s.sp)}</span><span class="cats">${s.cat.map(c => `<span class="tag b">${esc(catShort(c))}</span>`).join('')}${dirMode === 'cat' ? `<span class="tag">${esc(zoneOf(s.z).n)}</span>` : ''}</span></span>${conf(s.c)}</button>`;
const nightRow = n => `<div class="row"><div class="grow"><b>${esc(n.n)}</b> <span class="muted">${esc(n.zh)}</span><div style="margin:4px 0 8px">${conf(n.c)}</div>
  <dl class="dl small"><dt>Métro</dt><dd>${esc(n.m)}</dd><dt>Horaires</dt><dd>${esc(n.h)}</dd><dt>Budget</dt><dd>${esc(n.b)}</dd><dt>Ambiance</dt><dd>${esc(n.vibe)}</dd><dt>Affluence</dt><dd>${esc(n.crowd)}</dd><dt>Retour</dt><dd>${esc(n.back)}</dd></dl></div></div>`;
RENDER.explore = () => {
  if (exTab === 'addr' && !ACL.prospect) { $('#dircat').innerHTML = ''; $('#dircount').textContent = 'Adresses de prospection : accès réservé'; $('#dir').innerHTML = lockPanel('prospect', pubN('shops'), 'adresse') + `<a class="row card" href="#adresses" style="text-decoration:none;align-items:center"><span class="gold">${ic('adresses', 22)}</span><span class="grow"><b>Adresses publiques</b><br><span class="small muted">Loisirs, food, détente et soirée, par quartier</span></span>${ic('chev')}</a>`; }
  else if (exTab === 'addr') {
    const used = CATS.filter(c => SHOPS.some(s => s.cat.includes(c.k)));
    $('#dircat').innerHTML = ['Toutes', ...used.map(c => c.k)].map(k => `<button data-c="${esc(k)}" class="${k === dirCat ? 'on' : ''}">${esc(k === 'Toutes' ? 'Toutes' : catShort(k))} <span class="muted">${k === 'Toutes' ? SHOPS.length : SHOPS.filter(s => s.cat.includes(k)).length}</span></button>`).join('');
    const L = SHOPS.filter(s => dirCat === 'Toutes' || s.cat.includes(dirCat));
    $('#dircount').textContent = `${L.length} adresse${L.length > 1 ? 's' : ''} · ${new Set(L.map(s => s.z)).size} quartier${new Set(L.map(s => s.z)).size > 1 ? 's' : ''}`;
    let html = '';
    if (dirMode === 'zone') {
      html = ZONES.filter(z => L.some(s => s.z === z.id)).map(z => { const Z = L.filter(s => s.z === z.id); const cats = [...new Set(Z.flatMap(s => s.cat))];
        return `<article class="zone"><header><div class="zh">${esc(z.zh)} · ${esc(z.d)}</div><h3 style="margin-top:2px">${esc(z.n)}</h3><p>Métro : ${esc(z.m)}<br>${esc(z.from)}</p><p>${esc(z.plan)}</p></header>
        <div class="row small" style="flex-wrap:wrap;gap:4px">${cats.map(c => `<span class="tag b">${esc(catShort(c))}</span>`).join('')}</div>
        ${Z.map(shopRow).join('')}<div class="row small muted">${esc(z.note)}</div></article>`; }).join('');
    } else {
      html = CATS.filter(c => L.some(s => s.cat.includes(c.k))).map(c => { const C = L.filter(s => s.cat.includes(c.k));
        return `<article class="zone"><header><h3>${esc(c.k)}</h3><p>${C.length} adresse${C.length > 1 ? 's' : ''} dans ${new Set(C.map(s => s.z)).size} quartier(s)</p></header>${C.map(shopRow).join('')}</article>`; }).join('');
    }
    const tips = dirCat === 'Équipement restaurant & grill' ? `<div class="card"><h3>Avant d’acheter pour le restaurant</h3><ul style="margin:10px 0 0;padding-inline-start:18px;display:grid;gap:8px">${RESTO_TIPS.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div><div class="list">${GRILL_TERMS.map(g => `<div class="row" style="align-items:center"><div class="grow"><div style="font-size:18px;font-weight:600">${esc(g.zh)}</div><div class="small gold">${esc(g.py)}</div><div class="small muted">${esc(g.fr)}</div></div><button class="btn sm ghost" data-big="${esc(g.zh)}" data-py="${esc(g.py)}">Montrer</button></div>`).join('')}</div>` : '';
    $('#dir').innerHTML = tips + html + '<p class="small muted">Pastille rouge : adresse ou horaires à vérifier sur place. Touche une adresse pour la fiche complète.</p>';
  }
  if (exTab === 'city') {
    let pl = [...PLACES].sort((a, b) => b.score - a.score || b.free - a.free);
    if (cityF === 'free') pl = pl.filter(p => p.free);
    if (cityF === 'photo') pl = pl.filter(p => /nuit|soir|heure bleue|coucher/i.test(p.best));
    $('#places').innerHTML = pl.map(p => `<div class="row"><div class="grow"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><b>${esc(p.n)}</b><br><span class="small muted">${esc(p.zh)}</span></div><span class="tag ${p.free ? 'ok' : 'red'}">${p.free ? 'Gratuit' : 'Payant'}</span></div>
      <span class="dots" aria-label="Intérêt ${p.score} sur 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= p.score ? 'f' : ''}"></i>`).join('')}</span>
      <dl class="dl small" style="margin-top:10px"><dt>Entrée</dt><dd>${esc(p.price)}</dd><dt>Horaires</dt><dd>${esc(p.h)}</dd><dt>Moment</dt><dd>${esc(p.best)}</dd><dt>Photo</dt><dd>${esc(p.photo)}</dd><dt>Métro</dt><dd>${esc(p.m)}</dd><dt>Trajet</dt><dd>${esc(p.from)}</dd><dt>Fiabilité</dt><dd>${conf(p.c)} ${srcLink(p.src)}</dd></dl>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-onmap="place:${PLACES.indexOf(p)}">${ic('pin', 16)} Sur la carte</button>${mapLinks(p.ll, p.zh)}</div></div></div>`).join('');
    $('#nightlist').innerHTML = NIGHT.slice(0, 3).map(nightRow).join('') + `<a class="row" href="#nightlife" style="text-decoration:none"><span class="grow">Toutes les soirées</span>${ic('chev')}</a>`;
  }
  if (exTab === 'move') {
    $('#routes').innerHTML = ROUTES.map(r => `<div class="card"><h3>${esc(r.t)}</h3><div style="margin:6px 0">${conf(r.c)}</div><p class="small muted" style="margin-bottom:4px">${esc(r.cost)} · ${esc(r.dur)}</p><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><div class="small">${r.src.map(srcLink).join(' · ')}</div></div>`).join('')
      + `<div class="card"><h3>Circuit ligne 3 : 3 quartiers de marchés</h3><p class="small muted" style="margin:6px 0">Estimation · à vérifier dans Amap</p><ol class="steps"><li>Hongshan, ligne 4 → Children’s Palace (少年宫).</li><li>Ligne 3 → Huaxin (华新) : nord de Huaqiangbei.</li><li>Ligne 3 → Laojie (老街) ou Shaibu (晒布) : Dongmen, tissus et mercerie.</li><li>Ligne 3 → Tianbei (田贝) ou Shuibei (水贝) : bijoux et or.</li><li>Retour : ligne 3 → Children’s Palace, ligne 4 → Hongshan.</li></ol></div>`;
    $('#metrofacts').innerHTML = [
      ['Paiement', 'QR « Shenzhen Metro » dans Alipay, ou sans-contact avec une carte étrangère aux portiques (en test depuis juillet 2026).', 'card'],
      ['Tarif', '2 CNY jusqu’à 4 km, puis selon la distance ; jusqu’à 14 CNY environ.', 'fare'],
      ['Horaires', 'Premiers trains : 05:36 à Airport (L11, en semaine), 06:14 à Hongshan (L4, en semaine). Derniers vers 23:00–00:40 selon la ligne. Vérifier le jour même.', 'l11t'],
      ['Ligne 11', 'Voiture « Business » : tarif triple. Rester en voiture standard.', 'l11h'],
      ['Taxi', 'À éviter pour le budget. La nuit, à l’aéroport, les VTC sont rares et chers (presse locale, mars 2026).', '']
    ].map(([k, v, s]) => `<div class="row"><div class="grow"><b>${k}</b><div class="small" style="margin-top:2px">${esc(v)}</div><div>${srcLink(s)}</div></div></div>`).join('');
  }
};
function shopSheet(id) {
  const m = SHOPS.find(x => x.id === id); if (!m) return; const z = zoneOf(m.z);
  const others = SHOPS.filter(x => x.z === m.z && x.id !== m.id);
  const pos = m.ll ? `${esc(QTXT[m.q] || 'Approximative')}${m.qn ? `, ${esc(m.qn)}` : ''}` : 'Inconnue : chercher le nom chinois dans Amap';
  openSheet(m.n, `<div class="ph">${esc(m.zh)}</div>
   <dl class="dl" style="margin-top:16px"><dt>Adresse 中文</dt><dd>${esc(m.zha)}</dd><dt>Adresse EN</dt><dd>${esc(m.en)}</dd><dt>Position</dt><dd>${pos}</dd><dt>Quartier</dt><dd>${esc(z.n)} (${esc(z.d)})</dd><dt>Métro</dt><dd>${esc(m.m)}</dd><dt>Horaires</dt><dd>${esc(m.h)}</dd><dt>Sam. / dim.</dt><dd>${esc(m.we)}</dd><dt>Spécialités</dt><dd>${esc(m.sp)}</dd><dt>Catégories</dt><dd>${m.cat.map(c => `<span class="tag b">${esc(catShort(c))}</span>`).join(' ')}</dd>${m.tip ? `<dt>Conseil</dt><dd>${esc(m.tip)}</dd>` : ''}<dt>Fiabilité</dt><dd>${conf(m.c)} · vérifié le 13/12/2026</dd><dt>Sources</dt><dd>${m.src.map(srcLink).join('<br>')}</dd></dl>
   <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">${m.ll ? `<button class="btn sm p" data-onmap="shop:${m.id}">${ic('pin', 16)} Sur la carte</button>` : ''}<button class="btn sm" data-cp="${esc(m.zha)}">${ic('copy', 16)} Copier l’adresse</button><button class="btn sm" data-big="${esc(m.zha)}" data-py="${esc(m.en)}">Montrer</button>${mapLinks(m.ll, m.zh.split('（')[0])}</div>
   ${others.length ? `<h3 style="margin-top:22px">Dans le même quartier</h3><div class="list" style="margin-top:10px">${others.map(o => `<button class="row itr" data-fiche="${o.id}"><span class="grow"><b>${esc(o.n)}</b><span class="small muted d">${o.cat.map(catShort).join(' · ')}</span></span><span class="muted" aria-hidden="true">${ic('chev', 16)}</span></button>`).join('')}</div>` : ''}`);
}
$('#dir').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) shopSheet(b.dataset.s); });
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cp]'); if (c) copy(c.dataset.cp);
  const o = e.target.closest('[data-onmap]'); if (o) showOnMap(o.dataset.onmap);
  const f = e.target.closest('[data-fiche]'); if (f) { LM?.closePopup(); shopSheet(f.dataset.fiche); }
  const d = e.target.closest('[data-day]'); if (d) { const i = S.days.findIndex(x => x.d === d.dataset.day); if (i >= 0) dayIx = i; }
});

/* ---------- Photos ---------- */
const photoURL = new Map();
async function photoSrc(id) { if (!id) return ''; if (photoURL.has(id)) return photoURL.get(id); try { const b = (await DB.get('photos', id)) || await cloudPhoto(id); if (!b) return ''; const u = URL.createObjectURL(b); photoURL.set(id, u); return u; } catch { return ''; } }
function compress(file, max = 900, q = .62) {
  return new Promise((res, rej) => { const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(), 'image/jpeg', q); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(); }; img.src = u; });
}
function pickPhoto() {
  return new Promise(res => { const inp = $('#cam'); inp.value = ''; inp.onchange = async () => { const f = inp.files[0]; if (!f) return res(null); try { const b = await compress(f), id = 'p_' + uid(); await DB.put('photos', id, b); res(id); } catch { toast('Photo illisible'); res(null); } }; inp.click(); });
}
const photosOf = p => (p && p.photos && p.photos.length) ? p.photos : (p && p.photo ? [p.photo] : []);
function pickPhotos(max = 6) {
  return new Promise(res => { const inp = $('#lib'); inp.value = ''; inp.onchange = async () => { const fs = [...inp.files].slice(0, max), ids = []; if (fs.length > 1) toast(`Compression de ${fs.length} photos…`); for (const f of fs) { try { const b = await compress(f), id = 'p_' + uid(); await DB.put('photos', id, b); ids.push(id); } catch {} } res(ids); }; inp.click(); });
}
function galleryView(ids, start = 0, onCover = null) {
  openSheet(`Photos (${ids.length})`, `<div class="gv" id="gv">${ids.map(id => `<div data-ph="${esc(id)}"></div>`).join('')}</div><p class="small muted" style="margin-top:8px;text-align:center">${ids.length > 1 ? 'Fais glisser pour voir les autres angles.' : ''}</p>${onCover && ids.length > 1 ? '<button class="btn sm" id="gvcover" style="margin-top:8px">Mettre cette photo en couverture</button>' : ''}`, pn => { hydrate(pn).then(() => { const g = $('#gv', pn); g.scrollLeft = g.clientWidth * start; }); $('#gvcover', pn)?.addEventListener('click', () => { const g = $('#gv', pn), i = Math.round(g.scrollLeft / g.clientWidth); onCover(i); closeSheet(); }); });
}
async function hydrate(root) { for (const el of $$('[data-ph]', root)) { const u = await photoSrc(el.dataset.ph); if (u) el.innerHTML = `<img src="${u}" alt="">` + (el.dataset.nb ? `<span class="nb">${esc(el.dataset.nb)}</span>` : ''); } }

/* ---------- COMPTES ET ACCÈS (Firebase Auth + Firestore) ----------
   Sans compte : structure, programme loisirs et découverte, food, météo, « à ne pas manquer », taux, compteurs, vols, carte des grands lieux.
   Sur autorisation de l'admin : Product Scout, fournisseurs, prospection (adresses + détail du programme), infos perso.
   Les données privées ne sont pas dans les fichiers publics : elles vivent dans Firestore, protégées par les règles de sécurité. */
const FB = {
  cfg: {apiKey: 'AIzaSyBFv0qF3NoEeNANFvT4AJOSjJA86P6uhTc', authDomain: 'chine-voyages.firebaseapp.com', projectId: 'chine-voyages', storageBucket: 'chine-voyages.firebasestorage.app', messagingSenderId: '22941209924', appId: '1:22941209924:web:0cffc2c3ad8cdcd3d1f311'},
  js: [['app', 'sha384-ZaR6mWzmJtrRibZ1Vm7SoHFr8OXjyAuGAXalGDKqbxFT18oi/z+oZLIRFkpeNor1'], ['auth', 'sha384-I1LYojsZ5RM1cOda44Z2h42Qa6YfsQ1XkXxREnhp4ueYBR/4d1pG1K+NZM537Vsj'], ['firestore', 'sha384-Ke0FJhH7LyRqDxZ0wt+/OXV38yfQVu7g9VPEEGjYmB4RVOY/ta04uecRhsMwT7V3']].map(([n, h]) => [`https://www.gstatic.com/firebasejs/10.14.1/firebase-${n}-compat.js`, h])
};
const ADMIN_EMAIL = 'isma.aboubacar22@gmail.com';
const SECS = [['scout', 'Product Scout', 'Produits, photos, prix par fournisseur'], ['suppliers', 'Fournisseurs', 'Supplier Book : contacts, WeChat, stands'], ['prospect', 'Prospection', 'Adresses des marchés et étapes de prospection du programme'], ['perso', 'Infos perso', 'Hébergement, réservations, budget, liste de souhaits']];
const SEC_N = Object.fromEntries(SECS.map(s => [s[0], s[1]]));
const LOCAL_KEYS = ['done', 'weather'];
const SYNC = ['budget', 'products', 'suppliers', 'days', 'settings', 'wish', 'carnet', 'priv'];
// Documents du carnet de référence lisibles par un compte autorisé, et la section qui les ouvre
const REFDOCS = [['products', 'scout'], ['suppliers', 'suppliers'], ['wish', 'perso'], ['budget', 'perso'], ['settings', 'perso'], ['perso', 'perso'], ['daysX', 'perso'], ['shops', 'prospect'], ['daysP', 'prospect']];
const TRIP0 = clone(TRIP);
let MODE = 'ref';
const CL = {sdk: false, auth: null, db: null, user: null, admin: false, adminUid: '', grants: {}, hook: '', req: null, ready: false};
const ACL = {edit: false, scout: false, suppliers: false, prospect: false, rp: false};
let PRIV = {shops: [], resto: [], grill: [], todoP: [], todoX: [], perso: null, hostel: null, daysP: {}, daysX: {}};
let REFC = {pub: null, docs: {}};
let STAMPS = {};
const LS = {get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} }};

function computeACL() {
  const own = MODE === 'own', g = CL.admin ? {scout: true, suppliers: true, prospect: true, perso: true} : (CL.grants || {});
  ACL.edit = own; ACL.scout = own || !!g.scout; ACL.suppliers = own || !!g.suppliers; ACL.prospect = !!g.prospect; ACL.rp = !!g.perso;
  const h = document.documentElement.classList;
  h.toggle('ro', !own); h.toggle('admin', CL.admin); h.toggle('signed', !!CL.user);
  const a = $('#acct'); if (a) { const n = CL.user ? (CL.user.displayName || CL.user.email || '?').trim()[0].toUpperCase() : ''; a.innerHTML = `<i>${CL.user ? esc(n) : ic('compte', 18)}</i>`; a.setAttribute('aria-label', CL.user ? `Compte : ${CL.user.email}` : 'Se connecter'); }
  const c = $('#cnacct'); if (c) { c.textContent = CL.user ? (CL.admin ? 'Admin' : 'Mon compte') : 'Se connecter'; c.href = CL.admin ? '#admin' : '#compte'; }
}
const grantsTxt = () => SECS.filter(s => CL.admin || CL.grants?.[s[0]]).map(s => s[1]);

/* Accès refusé : explication + connexion ou demande d'accès */
function accessSheet(sec) {
  const what = sec === 'edit' ? 'Ce carnet est en lecture seule. Crée ton propre carnet pour le modifier.' : `« ${SEC_N[sec] || 'Cette section'} » est réservée. L’admin ouvre l’accès compte par compte.`;
  openSheet('Accès réservé', `<div class="lkhead">${ic('lock', 28)}<p>${esc(what)}</p></div>
   <div style="display:grid;gap:10px;margin-top:16px">${sec === 'edit' ? `<button class="btn p" data-mycarnet>${CL.user ? 'Créer ou ouvrir mon carnet' : 'Créer mon carnet'}</button>` : CL.user ? `<button class="btn p" data-askaccess="${esc(sec)}">Demander l’accès</button>` : '<a class="btn p" href="#compte" data-close>Se connecter pour demander l’accès</a>'}<button class="btn" data-close>Fermer</button></div>`);
}
const guard = (fn, sec = 'scout') => (...a) => (sec === 'edit' ? ACL.edit : ACL[sec]) ? fn(...a) : accessSheet(sec);
document.addEventListener('click', e => {
  const a = e.target.closest('[data-access]'); if (a) accessSheet(a.dataset.access);
  const r = e.target.closest('[data-askaccess]'); if (r) { closeSheet(); askAccess(r.dataset.askaccess); }
  const m = e.target.closest('[data-mycarnet]'); if (m) { closeSheet(); carnetEntry(); }
});
const lockPanel = (sec, n, noun) => `<div class="lockcta">${ic('lock', 28)}${n != null ? `<div class="n">${n}</div><div class="muted">${esc(noun)}${n > 1 ? 's' : ''} dans le carnet de référence</div>` : ''}<p class="small muted" style="max-width:30em">${esc(SECS.find(s => s[0] === sec)?.[2] || '')} : visible uniquement avec l’autorisation de l’admin.</p><button class="btn p" data-access="${sec}">${CL.user ? 'Demander l’accès' : 'Se connecter'}</button></div>`;
const pubN = k => REFC.pub && Number.isFinite(REFC.pub[k]) ? REFC.pub[k] : null;

/* ---------- Programme : étapes privées ---------- */
const PV_LBL = {prospect: 'Prospection', perso: 'Temps personnel'};
function privText(i) {
  if (!i.pv) return null;
  const pid = i.pid || i.id;
  if (i.pv === 'prospect' && ACL.prospect) return PRIV.daysP[pid] || null;
  if (i.pv === 'perso' && ACL.rp) return PRIV.daysX[pid] || null;
  return null;
}
function refDays() {
  let base = DAYS; try { if (REFC.pub?.days) base = JSON.parse(REFC.pub.days); } catch {}
  return base.map(d => ({...clone(d), items: d.items.map((i, n) => { const id = i.pid || `${d.d}-${n}`, t = privText({...i, pid: i.pid || id}); return i.pv ? (t ? {...i, id, k: t.k, n: t.n, open: true} : {at: i.at, k: PV_LBL[i.pv], n: '', pv: i.pv, pid: i.pid, id, lk: true, ...(i.tr ? {tr: i.tr} : {})}) : {...i, id}; })}));
}
function splitDays(days) {
  const P = {}, X = {}, T = o => o.tr ? {tr: o.tr} : {}, pub = days.map(d => ({d: d.d, t: d.t, h: d.h, ...(d.last ? {last: d.last} : {}), items: d.items.map(i => { if (!i.pv) return {at: i.at, k: i.k, n: i.n || '', ...T(i)}; const pid = i.pid || i.id; (i.pv === 'prospect' ? P : X)[pid] = {k: i.k, n: i.n || ''}; return {at: i.at, k: PV_LBL[i.pv], pv: i.pv, pid, ...T(i)}; })}));
  return {P, X, pub};
}
// Admin : marque prospection / perso les étapes connues du contenu privé, et remplit celles du modèle
function tagPriv() {
  if (!S.priv) return 0; let n = 0;
  const byK = new Map(); for (const [pv, M] of [['prospect', S.priv.daysP || {}], ['perso', S.priv.daysX || {}]]) for (const [pid, t] of Object.entries(M)) byK.set(t.k, {pv, pid, t});
  for (const d of S.days) for (const i of d.items) {
    if (i.pid && i.lk === undefined && (i.k === PV_LBL.prospect || i.k === PV_LBL.perso)) { const M = i.pv === 'perso' ? S.priv.daysX : S.priv.daysP, t = M?.[i.pid]; if (t) { i.k = t.k; i.n = t.n; n++; } }
    const m = byK.get(i.k); if (m && !i.pv) { i.pv = m.pv; i.pid = m.pid; n++; }
  }
  return n;
}
const privReady = () => !!(S.priv && Object.keys(S.priv.daysP || {}).length);

/* Contenu privé effectif (admin : son fichier ; compte autorisé : documents Firestore du carnet de référence) */
function applyPriv() {
  if (CL.admin && S.priv) { const sp = splitDays(S.days); PRIV = {...PRIV, ...S.priv, daysP: {...(S.priv.daysP || {}), ...sp.P}, daysX: {...(S.priv.daysX || {}), ...sp.X}}; }
  else { const D = REFC.docs; PRIV = {shops: D.shops?.shops || [], src: D.shops?.src || {}, zones: D.shops?.zones || {}, resto: D.shops?.resto || [], grill: D.shops?.grill || [], todoP: D.shops?.todoP || [], perso: D.perso?.perso || null, todoX: D.perso?.todoX || [], hostel: D.perso?.hostel || null, daysP: D.daysP || {}, daysX: D.daysX || {}}; }
  const own2 = MODE === 'own' && S.carnet && !S.carnet.ref;
  SHOPS.splice(0, SHOPS.length, ...(ACL.prospect ? PRIV.shops : []));
  RESTO_TIPS.splice(0, RESTO_TIPS.length, ...(ACL.prospect ? PRIV.resto : []));
  GRILL_TERMS.splice(0, GRILL_TERMS.length, ...(ACL.prospect ? PRIV.grill : []));
  if (ACL.prospect && PRIV.src) Object.assign(SRC, PRIV.src);
  if (ACL.prospect && PRIV.zones) ZONES.forEach(z => Object.assign(z, PRIV.zones[z.id] || {}));
  if (own2) { const c = S.carnet; Object.assign(TRIP, {start: c.start, end: c.end, arrival: `${c.start}T09:00:00+08:00`, back: `${c.end}T20:00:00+08:00`, engaged: [], bookings: []}); }
  else { Object.assign(TRIP, clone(TRIP0)); if (ACL.rp && PRIV.perso) { const p = PRIV.perso.bookings || [], b = TRIP0.bookings; TRIP.engaged = PRIV.perso.engaged || []; TRIP.bookings = [b[0], ...p.slice(0, 2), ...b.slice(1), ...p.slice(2)].filter(Boolean); } }
  POIS = null;
}
function applyRef() {
  if (MODE !== 'ref') return;
  const D = REFC.docs, B = S.budget;
  S.products = ACL.scout ? D.products || [] : [];
  S.suppliers = ACL.suppliers ? D.suppliers || [] : [];
  S.wish = ACL.rp ? D.wish || [] : [];
  S.budget = ACL.rp && D.budget ? {...D.budget, rate: B.rate, rateAt: B.rateAt, rateSrc: B.rateSrc} : {total: null, rate: B.rate, rateAt: B.rateAt, rateSrc: B.rateSrc, exps: []};
  S.settings = {...(ACL.rp && D.settings ? D.settings : {}), eco: !!LS.get('szcc-eco', false)};
  applyPriv(); // PRIV d'abord : refDays() en dépend
  S.days = refDays();
}

/* ---------- Chargement du SDK Firebase (après le premier affichage) ---------- */
function loadFB() {
  if (window.firebase?.firestore) return Promise.resolve(true);
  return FB.js.reduce((p, [u, h]) => p.then(ok => ok && new Promise(res => { const s = document.createElement('script'); s.src = u; s.integrity = h; s.crossOrigin = 'anonymous'; s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s); })), Promise.resolve(true));
}
async function cloudInit() {
  if (!(await loadFB()) || !window.firebase) { CL.ready = true; return; }
  try {
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FB.cfg);
    CL.auth = app.auth(); CL.db = app.firestore(); CL.sdk = true;
    // Tests locaux uniquement (localhost) : émulateurs Firebase, jamais en production
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && LS.get('szcc-emu', false)) { CL.auth.useEmulator('http://127.0.0.1:9099', {disableWarnings: true}); CL.db.useEmulator('127.0.0.1', 8080); }
    try { await CL.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch {}
    CL.auth.getRedirectResult().catch(e => authErr(e));
    CL.auth.onAuthStateChanged(u => onUser(u).catch(e => console.warn('auth', e)));
  } catch (e) { console.warn('firebase', e); CL.ready = true; }
}
const udoc = (uid, name) => CL.db.doc(`u/${uid}/doc/${name}`);
const wrap = v => ({at: Date.now(), j: JSON.stringify(v ?? null)});
const unwrap = s => { try { return s?.exists ? JSON.parse(s.data().j) : undefined; } catch { return undefined; } };

async function onUser(u) {
  CL.user = u; CL.admin = !!(u && u.email && u.email.toLowerCase() === ADMIN_EMAIL && u.emailVerified);
  if (!u) {
    CL.grants = {}; CL.req = null; LS.del('szcc-acl');
  } else {
    try { await CL.db.doc(`users/${u.uid}`).set({email: u.email || '', name: u.displayName || '', photo: u.photoURL || '', last: Date.now()}, {merge: true}); } catch {}
    try { const m = await CL.db.doc('meta/app').get(); CL.adminUid = m.exists ? m.data().adminUid || '' : ''; CL.hook = m.exists ? m.data().hook || '' : ''; } catch {}
    if (CL.admin && CL.adminUid !== u.uid) { try { await CL.db.doc('meta/app').set({adminUid: u.uid}, {merge: true}); CL.adminUid = u.uid; } catch (e) { console.warn('meta', e); } }
    if (!CL.admin) { try { const g = await CL.db.doc(`grants/${u.uid}`).get(); CL.grants = g.exists ? g.data() : {}; } catch { } try { const r = await CL.db.doc(`requests/${u.uid}`).get(); CL.req = r.exists ? r.data() : null; } catch {} }
    LS.set('szcc-acl', {uid: u.uid, admin: CL.admin, adminUid: CL.adminUid, grants: CL.grants, hook: CL.hook});
    // Carnet local d'un autre compte : on le retire avant de charger celui-ci
    const owner = await DB.get('kv', 'owner');
    if (owner && owner !== u.uid) { await clearOwn(); await DB.put('kv', 'owner', u.uid); return location.reload(); }
    if (CL.admin && MODE !== 'own') { LS.set('szcc-mode', 'own'); await DB.put('kv', 'owner', u.uid); return location.reload(); }
    if (MODE === 'own' && !owner) await DB.put('kv', 'owner', u.uid);
  }
  computeACL(); CL.ready = true;
  if (MODE === 'own' && u) { if (CL.admin && !S.carnet) { S.carnet = {ref: true, title: 'Shenzhen', city: 'Shenzhen', start: TRIP0.start, end: TRIP0.end}; save('carnet'); } const ch = await pullOwn(); if (ch) afterLoad(); }
  if (MODE === 'ref') await refreshRef();
  if (MODE === 'own' && !CL.admin) await refreshRef(true);
  applyPriv(); route();
}
function authErr(e) {
  if (!e || !e.code) return;
  const M = {'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/invalid-credential': 'E-mail ou mot de passe incorrect.', 'auth/wrong-password': 'E-mail ou mot de passe incorrect.', 'auth/user-not-found': 'Aucun compte avec cet e-mail.', 'auth/email-already-in-use': 'Un compte existe déjà avec cet e-mail : connecte-toi.', 'auth/weak-password': 'Mot de passe trop court : 6 caractères minimum.', 'auth/invalid-email': 'E-mail invalide.', 'auth/network-request-failed': 'Pas de réseau : réessaie en ligne.', 'auth/too-many-requests': 'Trop d’essais. Réessaie dans quelques minutes.', 'auth/unauthorized-domain': 'Domaine non autorisé dans Firebase (Authentication → Settings → Authorized domains).', 'auth/operation-not-allowed': 'Méthode de connexion non activée dans Firebase.'};
  const m = M[e.code] ?? `Connexion impossible (${e.code}).`; if (m) { toast(m); const el = $('#authmsg'); if (el) el.textContent = m; }
}

/* ---------- Synchronisation du carnet personnel (cet appareil ⇄ compte) ---------- */
const dirty = new Set(); let pushT = 0;
function queuePush(k) { dirty.add(k); clearTimeout(pushT); pushT = setTimeout(pushDirty, 1500); }
async function pushDirty() {
  if (!CL.user || MODE !== 'own' || !navigator.onLine) return;
  for (const k of [...dirty]) { try { await pushKey(k); dirty.delete(k); } catch (e) { console.warn('push', k, e); } }
  LS.set('szcc-synced', Date.now());
}
async function pushKey(k) {
  const uid = CL.user.uid, at = STAMPS[k] || Date.now();
  await udoc(uid, k).set({at, j: JSON.stringify(S[k] ?? null)});
  if (CL.admin) {
    if (k === 'days' || k === 'priv') { tagPriv(); const sp = splitDays(S.days); await udoc(uid, 'daysP').set(wrap(sp.P)); await udoc(uid, 'daysX').set(wrap(sp.X)); }
    if (k === 'priv' && S.priv) { const p = S.priv; await udoc(uid, 'shops').set(wrap({shops: p.shops || [], src: p.src || {}, zones: p.zones || {}, resto: p.resto || [], grill: p.grill || [], todoP: p.todoP || []})); await udoc(uid, 'perso').set(wrap({perso: p.perso || null, todoX: p.todoX || [], hostel: p.hostel || null})); }
    if (['days', 'priv', 'products', 'suppliers'].includes(k)) await publishPub(k === 'days' || k === 'priv');
  }
  if (['products', 'suppliers', 'wish'].includes(k)) await pushPhotos();
}
// Version publique : programme anonymisé + compteurs. Publiée seulement si le contenu privé est chargé (sinon des étapes privées non marquées partiraient en clair).
async function publishPub(withDays) {
  const d = {at: Date.now(), products: S.products.length, suppliers: S.suppliers.length, shops: (S.priv?.shops || []).length};
  if (withDays && privReady()) d.days = JSON.stringify(splitDays(S.days).pub);
  await CL.db.doc('pub/shenzhen').set(d, {merge: true});
}
async function pushPhotos() {
  const ids = [...S.products.flatMap(photosOf), ...S.suppliers.map(s => s.qr), ...(S.wish || []).map(w => w.photo)].filter(Boolean);
  const up = new Set((await DB.get('kv', 'upl')) || []);
  for (const id of ids) {
    if (up.has(id)) continue;
    try { const b = await DB.get('photos', id); if (!b) continue; let d = await blobToData(b); if (d.length > 900000) d = await blobToData(await recompress(b, 800, .55)); await CL.db.doc(`u/${CL.user.uid}/photos/${id}`).set({d}); up.add(id); } catch (e) { console.warn('photo', e); break; }
  }
  await DB.put('kv', 'upl', [...up]);
}
async function pullOwn() {
  if (!CL.user || !navigator.onLine) return false;
  const uid = CL.user.uid; let changed = false;
  const snaps = await Promise.all(SYNC.map(k => udoc(uid, k).get().catch(() => null)));
  SYNC.forEach((k, n) => {
    const s = snaps[n], d = s?.exists ? s.data() : null, la = STAMPS[k] || 0;
    if (d && d.at > la) { try { const v = JSON.parse(d.j); if (v !== null) { S[k] = k === 'budget' ? {...S.budget, ...v} : v; DB.put('kv', k, S[k]); } STAMPS[k] = d.at; changed = true; } catch {} }
    else if (la > (d?.at || 0)) queuePush(k);
  });
  await DB.put('kv', 'stamps', STAMPS);
  if (CL.admin && changed) tagPriv();
  return changed;
}
async function refreshRef(privOnly) {
  if (!CL.db || !navigator.onLine) return;
  if (!privOnly) { try { const p = await CL.db.doc('pub/shenzhen').get(); REFC.pub = p.exists ? p.data() : null; } catch {} }
  if (CL.user && CL.adminUid && !CL.admin) {
    for (const [name, sec] of REFDOCS) {
      if (privOnly && !['shops', 'daysP'].includes(name)) continue;
      if (!CL.grants?.[sec]) { delete REFC.docs[name]; continue; }
      try { REFC.docs[name] = unwrap(await udoc(CL.adminUid, name).get()) ?? null; } catch (e) { if (e.code === 'permission-denied') delete REFC.docs[name]; }
    }
  }
  if (!CL.user) REFC.docs = {};
  await DB.put('kv', 'refc', REFC); applyRef();
}
async function clearOwn() {
  for (const k of [...SYNC, 'stamps', 'owner', 'upl', 'daysV', 'refc']) { try { await DB.del('kv', k); } catch {} }
  try { await DB.clear('photos'); } catch {}
}
// Photo absente de cet appareil : récupérée dans le compte (le sien, ou celui de l'admin si l'accès est accordé)
async function cloudPhoto(id) {
  if (!CL.db || !CL.user || !navigator.onLine) return null;
  const owner = MODE === 'own' ? CL.user.uid : CL.adminUid; if (!owner) return null;
  try { const s = await CL.db.doc(`u/${owner}/photos/${id}`).get(); if (!s.exists) return null; const b = await (await fetch(s.data().d)).blob(); await DB.put('photos', id, b); return b; } catch { return null; }
}
function recompress(blob, max, q) {
  return new Promise(res => { const img = new Image(), u = URL.createObjectURL(blob); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => res(b || blob), 'image/jpeg', q); }; img.onerror = () => res(blob); img.src = u; });
}

/* ---------- Notifications e-mail (Google Apps Script) ---------- */
async function notify(type, data) {
  if (!CL.hook || !CL.user) return false;
  try { const idToken = await CL.user.getIdToken(); await fetch(CL.hook, {method: 'POST', mode: 'no-cors', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({type, idToken, app: location.origin + location.pathname, ...data})}); return true; } catch { return false; }
}
function reminderList() {
  const L = [], day = S.days, ville = MODE === 'own' && S.carnet && !S.carnet.ref ? S.carnet.city : 'Shenzhen';
  day.forEach((d, n) => {
    const prev = new Date(atTime(d.d, '20:00').getTime() - 864e5);
    const lines = d.items.map(i => `${i.at || '—'} · ${i.lk ? PV_LBL[i.pv] : i.k}`).join('\n');
    L.push({at: prev.toISOString(), title: `${ville} · demain, ${d.t}`, body: `${d.h || ''}\n\n${lines}\n\nCarnet : ${location.origin + location.pathname}#calendrier`});
    if (n === 0) L.push({at: new Date(atTime(d.d, '18:00').getTime() - 2 * 864e5).toISOString(), title: `${ville} · départ dans 2 jours`, body: `Ouvre le carnet en Wi-Fi et lance « Préparer mon voyage hors ligne » : carte, adresses, photos et taux enregistrés.\n\n${location.origin + location.pathname}#offline`});
  });
  return L.filter(x => Date.parse(x.at) > Date.now());
}
async function sendReminders() {
  if (!CL.user) return toast('Connecte-toi d’abord');
  if (!CL.hook) return toast('Notifications pas encore configurées par l’admin');
  const L = reminderList(); if (!L.length) return toast('Aucune date à venir dans ce carnet');
  const ok = await notify('reminders', {items: L}); LS.set('szcc-rem', ok ? Date.now() : 0);
  toast(ok ? `${L.length} rappels programmés sur ${CL.user.email}` : 'Envoi impossible : réessaie en ligne'); RENDER.compte?.();
}

/* ---------- Demande d'accès ---------- */
function askAccess(pre) {
  if (!CL.user) { location.hash = 'compte'; return; }
  openSheet('Demander l’accès', `<form class="form" id="rqf"><p class="small muted">L’admin reçoit ta demande par e-mail et choisit ce qu’il ouvre.</p>
   ${SECS.map(([k, l, d]) => `<label style="display:flex;gap:10px;align-items:flex-start;font-weight:600"><input type="checkbox" class="chk" name="s" value="${k}" ${k === pre || (!pre && k !== 'perso') ? 'checked' : ''} ${CL.grants?.[k] ? 'disabled' : ''}><span>${esc(l)}${CL.grants?.[k] ? ' · déjà accordé' : ''}<br><span class="small muted" style="font-weight:400">${esc(d)}</span></span></label>`).join('')}
   <label>Message (facultatif)<textarea name="msg" maxlength="500" placeholder="Qui es-tu, pourquoi cet accès ?"></textarea></label>
   <button class="btn p">Envoyer la demande</button></form>`, pn => {
    $('#rqf', pn).onsubmit = async e => { e.preventDefault(); const f = e.target, secs = $$('[name=s]:checked', f).map(i => i.value); if (!secs.length) return toast('Choisis au moins une section');
      const r = {email: CL.user.email || '', name: CL.user.displayName || '', at: Date.now(), msg: f.msg.value.trim().slice(0, 500), secs};
      try { await CL.db.doc(`requests/${CL.user.uid}`).set(r); CL.req = r; } catch { return toast('Envoi impossible : réessaie en ligne'); }
      notify('request', {secs: secs.map(s => SEC_N[s]), msg: r.msg}); closeSheet(); toast('Demande envoyée à l’admin'); RENDER.compte?.(); };
  });
}

/* ---------- Mode : carnet de référence ou carnet perso ---------- */
function setMode(m, hash) { LS.set('szcc-mode', m); if (hash) history.replaceState(null, '', '#' + hash); location.reload(); }
document.addEventListener('click', e => { const r = e.target.closest('[data-open-ref]'); if (r && MODE === 'own' && !CL.admin) { e.preventDefault(); setMode('ref', 'home'); } const o = e.target.closest('[data-open-own]'); if (o) { e.preventDefault(); MODE === 'own' ? (location.hash = 'home') : setMode('own', 'home'); } });
async function carnetEntry() {
  if (CL.admin) { location.hash = 'home'; return; }
  const has = MODE === 'own' ? !!S.carnet : !!(await DB.get('kv', 'carnet'));
  if (has) setMode('own', 'home'); else carnetForm();
}
function shiftDays(src, start, end) {
  const n = Math.max(1, Math.min(30, Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1)), out = [];
  const W = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  for (let k = 0; k < n; k++) { const d = new Date(Date.parse(start) + k * 864e5).toISOString().slice(0, 10), s = src[k], wd = W[new Date(d + 'T12:00:00Z').getUTCDay()];
    out.push({d, t: `${wd} ${+d.slice(8)}`, h: s ? s.h : 'Journée libre', ...(s && s.last ? {last: s.last} : {}), items: s ? s.items.filter(i => !i.pv && !i.lk).map(i => ({at: i.at, k: i.k, n: i.n || '', ...(i.tr ? {tr: i.tr} : {}), id: uid()})) : []}); }
  return out;
}
function carnetForm(edit) {
  const c = edit ? S.carnet : {title: 'Mon voyage à Shenzhen', city: 'Shenzhen', start: TRIP0.start, end: TRIP0.end};
  openSheet(edit ? 'Mon carnet' : 'Créer mon carnet', `<form class="form" id="cf">
   <p class="small muted">${edit ? 'Change le titre ou les dates : le programme suit les nouvelles dates.' : 'Ton carnet part du programme de Shenzhen (activités de loisir et de découverte). Tu le modifies ensuite à ta guise : programme, Scout, fournisseurs, budget, souhaits.'}</p>
   <label>Titre<input name="title" value="${esc(c.title)}" maxlength="60" required></label>
   <label>Ville<input name="city" value="${esc(c.city)}" maxlength="40" required></label>
   <div class="two"><label>Arrivée<input name="start" type="date" value="${esc(c.start)}" required></label><label>Départ<input name="end" type="date" value="${esc(c.end)}" required></label></div>
   ${edit ? '' : `<label>Base<select name="base"><option value="ref">Programme de Shenzhen (loisirs et découverte)</option><option value="empty">Carnet vide</option></select></label>`}
   <button class="btn p">${edit ? 'Enregistrer' : 'Créer mon carnet'}</button></form>`, pn => {
    $('#cf', pn).onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
      if (v.end < v.start) return toast('La date de départ précède l’arrivée'); if ((Date.parse(v.end) - Date.parse(v.start)) / 864e5 > 29) return toast('30 jours maximum');
      if (edit) { S.days = shiftDays(S.days, v.start, v.end).map((d, k) => ({...d, items: S.days[k] ? S.days[k].items : d.items})); Object.assign(S.carnet, {title: v.title, city: v.city, start: v.start, end: v.end}); save('carnet'); save('days'); closeSheet(); applyPriv(); route(); return toast('Carnet mis à jour'); }
      const base = v.base === 'empty' ? [] : (MODE === 'ref' ? S.days : refDays());
      const fresh = {carnet: {title: v.title, city: v.city, start: v.start, end: v.end, created: Date.now()}, days: shiftDays(base, v.start, v.end), products: [], suppliers: [], wish: [], settings: {eco: !!LS.get('szcc-eco', false)}, budget: {total: null, rate: S.budget.rate, rateAt: S.budget.rateAt, rateSrc: S.budget.rateSrc, exps: []}};
      const now = Date.now(), st = {}; for (const [k, val] of Object.entries(fresh)) { await DB.put('kv', k, val); st[k] = now; }
      await DB.put('kv', 'stamps', st); await DB.put('kv', 'daysV', DAYS_V); if (CL.user) await DB.put('kv', 'owner', CL.user.uid);
      closeSheet(); setMode('own', 'home'); };
  });
}
function resetCarnet() {
  confirmSheet('Réinitialiser ton carnet ? Programme, Scout, fournisseurs, budget et souhaits repartent de zéro, sur cet appareil et dans ton compte.', 'Réinitialiser', async () => {
    const c = S.carnet; S.days = shiftDays(refDays(), c.start, c.end); S.products = []; S.suppliers = []; S.wish = []; S.budget = {...S.budget, total: null, exps: []};
    for (const k of ['days', 'products', 'suppliers', 'wish', 'budget']) save(k); applyPriv(); route(); toast('Carnet réinitialisé');
  });
}

/* ---------- Offres : un produit, plusieurs fournisseurs du carnet ---------- */
const supName = id => S.suppliers.find(s => s.id === id)?.shop || '';
function offersOf(p) {
  if (Array.isArray(p.offers)) return p.offers;
  return (p.sup || p.price || p.shop) ? [{sup: p.sup || '', txt: p.sup ? '' : (p.shop || ''), price: p.price || '', p10: p.p10 || '', p50: p.p50 || '', p100: p.p100 || '', moq: p.moq || ''}] : [];
}
const offName = o => supName(o.sup) || o.txt || 'Fournisseur non renseigné';
const bestOf = p => offersOf(p).filter(o => +o.price > 0).reduce((a, o) => !a || +o.price < +a.price ? o : a, null);

/* ---------- SCOUT ---------- */
let scCat = 'Tous', scQ = ''; const cmpSel = new Set();
$('#scoutcat').onclick = e => { const b = e.target.closest('button'); if (!b) return; scCat = b.dataset.c; RENDER.scout(); };
$('#where').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goCat(b.dataset.go); });
$('#scoutq').oninput = e => { scQ = e.target.value.toLowerCase(); RENDER.scout(); };
RENDER.scout = () => {
  document.documentElement.classList.toggle('noscout', !ACL.scout);
  if (!ACL.scout) { $('#scoutcount').textContent = 'Accès réservé'; $('#prods').innerHTML = lockPanel('scout', pubN('products'), 'produit'); return; }
  $('#scoutcat').innerHTML = ['Tous', '__draft', '__fav', ...CATS.map(c => c.k)].map(c => { const n = c === 'Tous' ? S.products.length : c === '__fav' ? S.products.filter(p => p.fav).length : c === '__draft' ? S.products.filter(p => p.draft).length : S.products.filter(p => p.cat === c).length; if ((c === '__fav' || c === '__draft') && !n && scCat !== c) return ''; return `<button data-c="${esc(c)}" class="${c === scCat ? 'on' : ''}">${esc(c === 'Tous' ? 'Tous' : c === '__fav' ? '★ Favoris' : c === '__draft' ? 'Brouillons' : catShort(c))}${n ? ` <span class="muted">${n}</span>` : ''}</button>`; }).join('');
  const realCat = CATS.some(c => c.k === scCat), nAddr = !realCat ? 0 : SHOPS.filter(s => s.cat.includes(scCat)).length;
  $('#where').innerHTML = !realCat ? '' : !ACL.prospect ? '<span class="muted">Adresses d’achat : accès Prospection.</span>' : nAddr ? `<button class="btn sm ghost" data-go="${esc(scCat)}">Où acheter : ${nAddr} adresse${nAddr > 1 ? 's' : ''} en ${esc(catShort(scCat))}</button>` : '<span class="muted">Aucune adresse vérifiée pour cette catégorie : note tes trouvailles ici.</span>';
  const L = S.products.filter(p => (scCat === 'Tous' || (scCat === '__fav' ? p.fav : scCat === '__draft' ? p.draft : p.cat === scCat)) && (!scQ || [p.name, p.sub, p.loc, p.notes, ...offersOf(p).map(offName)].join(' ').toLowerCase().includes(scQ)));
  $('#scoutcount').textContent = `${S.products.length} produit${S.products.length > 1 ? 's' : ''} · ${S.suppliers.length} fournisseur${S.suppliers.length > 1 ? 's' : ''} dans le carnet`;
  $('#prods').innerHTML = L.length ? L.map(p => { const O = offersOf(p), b = bestOf(p); return `<div class="row prod" data-p="${p.id}"><div class="thumb" data-ph="${esc(photosOf(p)[0] || '')}" data-nb="${photosOf(p).length > 1 ? photosOf(p).length : ''}">${p.photo ? '' : 'Photo'}</div><button style="all:unset;cursor:pointer" data-open="${p.id}"><b>${esc(p.name)}</b><br><span class="small muted">${esc(p.sub || catShort(p.cat))}</span><br><span class="small">${b ? `Meilleur prix : <b>${esc(offName(b))}</b>` : O.length ? esc(offName(O[0])) : '<span class="muted">Aucun fournisseur lié</span>'}${O.length > 1 ? ` <span class="tag b">${O.length} offres</span>` : ''}</span></button><div class="price"><button class="favb" data-fav="${p.id}" aria-pressed="${!!p.fav}" aria-label="${p.fav ? 'Retirer des favoris' : 'Mettre en favori'} : ${esc(p.name)}" ${ACL.edit ? '' : 'disabled'}>${p.fav ? '★' : '☆'}</button><br>${b ? fmt(+b.price, 2) + ' ¥<br><span class="small muted">' + fmt(toEUR(+b.price, 'CNY')) + ' €</span>' : '—'}<br><label class="small muted" style="display:inline-flex;gap:6px;align-items:center;margin-top:4px;min-height:44px"><input type="checkbox" class="chk" data-cmp="${p.id}" ${cmpSel.has(p.id) ? 'checked' : ''} aria-label="Comparer">Comparer</label></div></div>`; }).join('')
    : `<div class="empty">${S.products.length ? 'Aucun résultat.' : 'Aucun produit. Ajoute ta première trouvaille avec une photo et le prix de chaque fournisseur.'}</div>`;
  $('#cmpbtn').disabled = cmpSel.size < 2; $('#cmpbtn').textContent = `Comparer (${cmpSel.size})`;
  hydrate($('#prods'));
};
$('#prods').addEventListener('change', e => { const c = e.target.closest('[data-cmp]'); if (!c) return; if (c.checked) { if (cmpSel.size >= 3) { c.checked = false; return toast('3 produits maximum'); } cmpSel.add(c.dataset.cmp); } else cmpSel.delete(c.dataset.cmp); RENDER.scout(); });
$('#prods').addEventListener('click', e => { const fv = e.target.closest('[data-fav]'); if (fv) { const p = S.products.find(x => x.id === fv.dataset.fav); if (p && ACL.edit) { p.fav = !p.fav; p.updated = Date.now(); save('products'); RENDER.scout(); $(`[data-fav="${p.id}"]`)?.focus(); toast(p.fav ? 'Ajouté aux favoris' : 'Retiré des favoris'); } return; } const o = e.target.closest('[data-open]'); if (o) productForm(S.products.find(p => p.id === o.dataset.open)); });
document.addEventListener('click', e => { const o = e.target.closest('[data-popen]'); if (o) productForm(S.products.find(p => p.id === o.dataset.popen)); });
$('#addprod').onclick = guard(() => productForm(), 'edit');
$('#quickprod').onclick = guard(async () => { const id = await pickPhoto(); if (!id) return; const t = new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai'}); S.products.unshift({id: uid(), name: `Brouillon ${t}`, cat: CATS[1].k, photos: [id], photo: id, draft: true, offers: [], created: Date.now()}); save('products'); scCat = '__draft'; RENDER.scout(); toast('Brouillon créé : complète-le plus tard'); }, 'edit');
const yn = (name, v) => `<select name="${name}"><option value="">—</option>${['Oui', 'Non', 'À demander'].map(o => `<option ${v === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
const productForm0 = guard(function (p, supId) {
  if (!p && !ACL.edit) return accessSheet('edit');
  const isNew = !p; p = p ? {...p} : {id: uid(), cat: CATS.some(c => c.k === scCat) ? scCat : CATS[1].k, created: Date.now()};
  let O = offersOf(p).map(o => ({...o}));
  if (isNew && supId) O = [{sup: supId, price: '', moq: ''}];
  if (!O.length) O = [{sup: '', price: '', moq: ''}];
  const subsOf = c => (CATS.find(x => x.k === c) || CATS[CATS.length - 1]).subs;
  const subs = c => subsOf(c).map(s => `<option ${p.sub === s ? 'selected' : ''}>${esc(s)}</option>`).join('');
  const f = (n, l, t = 'text', ph = '') => `<label>${l}<input name="${n}" type="${t}" value="${esc(p[n] ?? '')}" placeholder="${esc(ph)}"></label>`;
  const num = (k, l, v) => `<label>${l}<input data-k="${k}" type="number" inputmode="decimal" step="any" min="0" value="${esc(v ?? '')}"></label>`;
  const offRow = (o, i) => `<div class="offer" data-i="${i}"><div class="offh"><b>Offre ${i + 1}</b>${O.length > 1 ? `<button type="button" class="btn sm ghost" data-rmo="${i}">Retirer</button>` : ''}</div>
    <label>Fournisseur du carnet<select data-k="sup"><option value="">— Choisir —</option>${S.suppliers.map(s => `<option value="${s.id}" ${o.sup === s.id ? 'selected' : ''}>${esc(s.shop)}${s.stall ? ' · ' + esc(s.stall) : ''}</option>`).join('')}<option value="__new" ${!o.sup && o.txt ? 'selected' : ''}>+ Nouveau fournisseur…</option></select></label>
    <label class="newsup" ${!o.sup && o.txt ? '' : 'hidden'}>Nom du nouveau fournisseur<input data-k="txt" value="${esc(o.txt || '')}" placeholder="Ajouté au Supplier Book à l’enregistrement"></label>
    <div class="two">${num('price', 'Prix unitaire (¥)', o.price)}<label>MOQ<input data-k="moq" value="${esc(o.moq || '')}"></label></div>
    <div class="three">${num('p10', 'À 10 pcs (¥)', o.p10)}${num('p50', 'À 50 pcs (¥)', o.p50)}${num('p100', 'À 100 pcs (¥)', o.p100)}</div>
    <p class="small muted" data-eur></p></div>`;
  openSheet(isNew ? 'Nouveau produit' : 'Fiche produit', `<form class="form" id="pf">
   <div><div class="gal" id="pfgal"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm" id="pfcam">Appareil photo</button><button type="button" class="btn sm ghost" id="pflib">Galerie (plusieurs)</button></div><p class="small muted" style="margin-top:4px">Jusqu’à 6 photos, sous plusieurs angles. La première sert de couverture.</p></div>
   ${f('name', 'Nom du produit', 'text', 'Ex. chargeur GaN 65 W')}
   <div class="two"><label>Catégorie<select name="cat" id="pfcat">${CATS.map(c => `<option ${p.cat === c.k ? 'selected' : ''}>${esc(c.k)}</option>`).join('')}</select></label><label>Type<select name="sub" id="pfsub">${subs(p.cat)}</select></label></div>
   ${f('loc', 'Emplacement', 'text', 'Bâtiment, étage, stand')}
   <fieldset class="offers"><legend>Prix par fournisseur</legend><div id="pfoff"></div><button type="button" class="btn sm" id="pfaddo">+ Ajouter un fournisseur</button></fieldset>
   <label>Caractéristiques techniques<textarea name="specs">${esc(p.specs || '')}</textarea></label>
   <div class="two"><label>Qualité observée<select name="quality"><option value="">—</option>${[1, 2, 3, 4, 5].map(i => `<option value="${i}" ${+p.quality === i ? 'selected' : ''}>${'★'.repeat(i)}</option>`).join('')}</select></label><label>Personnalisation${yn('custom', p.custom)}</label></div>
   <div class="two"><label>Logo possible${yn('logo', p.logo)}</label>${f('ship', 'Expédition')}</div>
   <label class="ck" style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" class="chk" name="fav" ${p.fav ? 'checked' : ''}> ★ Favori</label>
   <label>Commentaires<textarea name="notes">${esc(p.notes || '')}</textarea></label>
   <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn p">Enregistrer</button>${isNew ? '' : '<button type="button" class="btn ghost" id="pfdel">Supprimer</button>'}</div></form>`, pn => {
    const fm = $('#pf', pn), box = $('#pfoff', pn);
    const read = () => { O = $$('.offer', box).map(r => Object.fromEntries($$('[data-k]', r).map(i => [i.dataset.k, i.value.trim()]))); };
    const eur = () => $$('.offer', box).forEach(r => { const v = +$('[data-k=price]', r).value; $('[data-eur]', r).textContent = v ? `≈ ${fmt(toEUR(v, 'CNY'))} € l’unité` : ''; });
    const draw = () => { box.innerHTML = O.map(offRow).join(''); eur(); };
    draw(); hydrate(pn);
    box.addEventListener('input', eur);
    box.addEventListener('change', e => { const s = e.target.closest('[data-k=sup]'); if (s) { const nw = $('.newsup', s.closest('.offer')); nw.hidden = s.value !== '__new'; if (!nw.hidden) $('input', nw).focus(); } });
    box.addEventListener('click', e => { const b = e.target.closest('[data-rmo]'); if (!b) return; read(); O.splice(+b.dataset.rmo, 1); draw(); });
    $('#pfaddo', pn).onclick = () => { read(); O.push({sup: '', price: '', moq: ''}); draw(); $$('.offer select', box).at(-1).focus(); };
    $('#pfcat', pn).onchange = e => { $('#pfsub', pn).innerHTML = subsOf(e.target.value).map(s => `<option>${esc(s)}</option>`).join(''); };
    let PH = [...photosOf(p)];
    const gal = () => { $('#pfgal', pn).innerHTML = PH.map((id, i) => `<span class="gi" role="button" tabindex="0" data-gv="${i}" data-ph="${esc(id)}" aria-label="Photo ${i + 1}"></span>`).join('') || '<span class="small muted">Aucune photo.</span>'; hydrate($('#pfgal', pn)).then(() => { $$('#pfgal .gi', pn).forEach((el, i) => { if (!i) el.insertAdjacentHTML('beforeend', '<span class="cv">Couverture</span>'); if (ACL.edit) el.insertAdjacentHTML('beforeend', `<button type="button" class="gx" data-gx="${i}" aria-label="Retirer la photo ${i + 1}">×</button>`); }); }); $('#pfcam', pn).disabled = $('#pflib', pn).disabled = PH.length >= 6; };
    gal();
    $('#pfgal', pn).onclick = e => { const x = e.target.closest('[data-gx]'); if (x) { e.stopPropagation(); PH.splice(+x.dataset.gx, 1); return gal(); } const g = e.target.closest('[data-gv]'); if (!g) return; galleryView(PH, +g.dataset.gv, ACL.edit ? i => { if (i > 0) { PH.unshift(...PH.splice(i, 1)); gal(); toast('Nouvelle couverture'); } } : null); };
    $('#pfcam', pn).onclick = async () => { const id = await pickPhoto(); if (id) { PH.push(id); gal(); } };
    $('#pflib', pn).onclick = async () => { const ids = await pickPhotos(6 - PH.length); if (ids.length) { PH.push(...ids); gal(); } };
    fm.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(fm)); d.fav = !!fm.fav.checked; if (!d.name.trim()) return toast('Nom requis');
      read(); let added = 0;
      O = O.map(o => { if (o.sup === '__new') { const nm = (o.txt || '').trim(); if (!nm) return {...o, sup: ''}; let s = S.suppliers.find(x => x.shop.toLowerCase() === nm.toLowerCase()); if (!s) { s = {id: uid(), shop: nm, created: Date.now(), rating: 0, fav: false}; S.suppliers.unshift(s); added++; } return {...o, sup: s.id, txt: ''}; } return o; })
        .filter(o => o.sup || o.txt || +o.price > 0);
      const b = O.filter(o => +o.price > 0).reduce((a, o) => !a || +o.price < +a.price ? o : a, null);
      Object.assign(p, d, {photos: PH, photo: PH[0] || '', draft: false, offers: O, sup: b?.sup || O[0]?.sup || '', price: b?.price || '', moq: b?.moq || '', p10: b?.p10 || '', p50: b?.p50 || '', p100: b?.p100 || '', shop: b ? offName(b) : '', updated: Date.now()});
      const i = S.products.findIndex(x => x.id === p.id); i < 0 ? S.products.unshift(p) : S.products[i] = p;
      save('products'); if (added) save('suppliers'); closeSheet(); route(); toast(added ? `Produit enregistré, ${added} fournisseur${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} au carnet` : 'Produit enregistré'); };
    $('#pfdel', pn)?.addEventListener('click', () => confirmSheet('Supprimer ce produit ?', 'Supprimer', () => { S.products = S.products.filter(x => x.id !== p.id); cmpSel.delete(p.id); photosOf(p).forEach(id => DB.del('photos', id)); save('products'); route(); }));
  });
});
$('#cmpbtn').onclick = guard(() => {
  const P = S.products.filter(p => cmpSel.has(p.id));
  const bp = p => bestOf(p) || {};
  const rows = [['Photo', p => `<div class="thumb" data-ph="${esc(p.photo || '')}"></div>`], ['Meilleur fournisseur', p => bestOf(p) ? esc(offName(bestOf(p))) : '—'], ['Prix unitaire', p => bp(p).price ? `${fmt(+bp(p).price)} ¥ · ${fmt(toEUR(+bp(p).price, 'CNY'))} €` : '—'], ['À 10 pcs', p => bp(p).p10 ? fmt(+bp(p).p10) + ' ¥' : '—'], ['À 50 pcs', p => bp(p).p50 ? fmt(+bp(p).p50) + ' ¥' : '—'], ['À 100 pcs', p => bp(p).p100 ? fmt(+bp(p).p100) + ' ¥' : '—'], ['MOQ', p => esc(bp(p).moq || '—')], ['Offres', p => offersOf(p).map(o => `${esc(offName(o))} : ${o.price ? fmt(+o.price) + ' ¥' : '—'}`).join('<br>') || '—'], ['Qualité', p => p.quality ? '★'.repeat(p.quality) : '—'], ['Logo', p => esc(p.logo || '—')], ['Personnalisation', p => esc(p.custom || '—')], ['Expédition', p => esc(p.ship || '—')], ['Caractéristiques', p => esc(p.specs || '—')]];
  const best = Math.min(...P.map(p => +bp(p).price || Infinity));
  openSheet('Comparaison', `<div class="scroll"><table class="cmp"><tr><th></th>${P.map(p => `<th style="color:var(--ink)">${esc(p.name)}${+bp(p).price === best ? ' <span class="tag ok">moins cher</span>' : ''}</th>`).join('')}</tr>${rows.map(([l, f]) => `<tr><th>${l}</th>${P.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</table></div>`, hydrate);
});

/* ---------- SUPPLIERS ---------- */
let supF = 'all', supQ = '';
$('#supf').onclick = e => { const b = e.target.closest('button'); if (!b) return; supF = b.dataset.f; $$('#supf button').forEach(x => x.classList.toggle('on', x === b)); RENDER.suppliers(); };
$('#supq').oninput = e => { supQ = e.target.value.toLowerCase(); RENDER.suppliers(); };
const prodsOf = id => S.products.filter(p => offersOf(p).some(o => o.sup === id));
RENDER.suppliers = () => {
  document.documentElement.classList.toggle('nosup', !ACL.suppliers);
  if (!ACL.suppliers) { $('#supcount').textContent = 'Accès réservé'; $('#sups').innerHTML = lockPanel('suppliers', pubN('suppliers'), 'fournisseur'); return; }
  let L = S.suppliers.filter(s => !supQ || [s.shop, s.seller, s.stall, s.addr, s.wechat, s.phone, s.cats, s.prods, s.notes, ...prodsOf(s.id).map(p => p.name)].join(' ').toLowerCase().includes(supQ));
  if (supF === 'fav') L = L.filter(s => s.fav); if (supF === 'ship') L = L.filter(s => s.shipBE || s.shipNE);
  L.sort((a, b) => (b.fav - a.fav) || ((b.rating || 0) - (a.rating || 0)));
  $('#supcount').textContent = `${S.suppliers.length} fournisseur${S.suppliers.length > 1 ? 's' : ''} · ${S.products.length} produit${S.products.length > 1 ? 's' : ''} au Scout`;
  $('#sups').innerHTML = L.length ? L.map(s => { const n = prodsOf(s.id).length; return `<div class="row prod"><div class="thumb" data-ph="${esc(s.qr || '')}">${s.qr ? '' : 'QR'}</div><button style="all:unset;cursor:pointer" data-sopen="${s.id}"><b>${s.fav ? '<span class="gold">★</span> ' : ''}${esc(s.shop)}</b><br><span class="small muted">${esc([s.stall, s.cats].filter(Boolean).join(' · ') || 'Stand ?')}</span>${s.wechat ? `<br><span class="small">WeChat : ${esc(s.wechat)}</span>` : ''}<br><span class="small">${n ? `${n} produit${n > 1 ? 's' : ''} lié${n > 1 ? 's' : ''}` : '<span class="muted">Aucun produit lié</span>'}</span></button><div class="price">${s.rating ? '<span class="gold">' + '★'.repeat(s.rating) + '</span>' : ''}<br>${s.shipBE ? '<span class="tag">BE</span> ' : ''}${s.shipNE ? '<span class="tag">NE</span>' : ''}</div></div>`; }).join('')
    : `<div class="empty">${S.suppliers.length ? 'Aucun résultat.' : 'Aucun vendeur. Photographie le QR WeChat du stand pour le retrouver après ton retour.'}</div>`;
  hydrate($('#sups'));
};
$('#sups').addEventListener('click', e => { const o = e.target.closest('[data-sopen]'); if (o) supForm(S.suppliers.find(s => s.id === o.dataset.sopen)); });
$('#addsup').onclick = guard(() => supForm(), 'edit');
document.addEventListener('click', e => { const b = e.target.closest('[data-newprod]'); if (b) ACL.edit ? productForm(null, b.dataset.newprod) : accessSheet('edit'); });
const supForm0 = guard(function (s) {
  if (!s && !ACL.edit) return accessSheet('edit');
  const isNew = !s; s = s ? {...s} : {id: uid(), created: Date.now(), rating: 0, fav: false};
  const f = (n, l, t = 'text', ph = '') => `<label>${l}<input name="${n}" type="${t}" value="${esc(s[n] ?? '')}" placeholder="${esc(ph)}"></label>`;
  const stars = () => [1, 2, 3, 4, 5].map(i => `<button type="button" data-r="${i}" class="${i <= s.rating ? 'f' : ''}" aria-label="${i} étoiles">★</button>`).join('');
  const linked = isNew ? [] : prodsOf(s.id);
  const lk = linked.length ? `<div class="list" style="margin-top:10px">${linked.map(p => { const o = offersOf(p).find(x => x.sup === s.id), b = bestOf(p), top = b && b.sup === s.id && offersOf(p).length > 1; return `<button type="button" class="row itr" data-popen="${p.id}"><span class="thumb" data-ph="${esc(p.photo || '')}" style="width:48px;height:48px;flex:none">${p.photo ? '' : ''}</span><span class="grow"><b>${esc(p.name)}</b><span class="small muted d">${o?.price ? fmt(+o.price) + ' ¥ · ' + fmt(toEUR(+o.price, 'CNY')) + ' €' : 'prix non noté'}${o?.moq ? ' · MOQ ' + esc(o.moq) : ''}</span></span>${top ? '<span class="tag ok">moins cher</span>' : ''}</button>`; }).join('')}</div>` : '<p class="small muted" style="margin-top:6px">Aucun produit lié pour l’instant.</p>';
  openSheet(isNew ? 'Nouveau vendeur' : 'Fiche vendeur', `<form class="form" id="sf">
   <div style="display:flex;gap:12px;align-items:center"><div class="thumb" id="sfph" data-ph="${esc(s.qr || '')}" style="width:96px;height:96px">QR</div><div style="display:grid;gap:8px"><button type="button" class="btn sm" id="sfcam">Photographier le QR / la carte</button><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" class="chk" name="fav" ${s.fav ? 'checked' : ''}> Favori</label></div></div>
   <div class="stars" id="sfst">${stars()}</div>
   ${f('shop', 'Nom de la boutique')}
   <div class="two">${f('seller', 'Vendeur')}${f('stall', 'N° de stand', 'text', 'Ex. 3F-A021')}</div>
   ${f('addr', 'Adresse / bâtiment')}
   <div class="two">${f('wechat', 'WeChat')}${f('phone', 'Téléphone', 'tel')}</div>
   ${f('cats', 'Catégories de produits')}
   ${isNew ? '' : `<fieldset class="offers"><legend>Produits liés au Scout (${linked.length})</legend>${lk}<button type="button" class="btn sm" data-newprod="${s.id}" style="margin-top:10px">+ Produit chez ce fournisseur</button></fieldset>`}
   <label>Autres produits proposés<textarea name="prods">${esc(s.prods || '')}</textarea></label>
   <label>Prix communiqués (notes)<textarea name="prices">${esc(s.prices || '')}</textarea></label>
   <div class="two">${f('moq', 'MOQ')}${f('pay', 'Paiement', 'text', 'Alipay, virement…')}</div>
   <label>Personnalisation${yn('custom', s.custom)}</label>
   <div style="display:flex;gap:18px;flex-wrap:wrap"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" class="chk" name="shipBE" ${s.shipBE ? 'checked' : ''}> Expédie en Belgique</label><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" class="chk" name="shipNE" ${s.shipNE ? 'checked' : ''}> Expédie au Niger</label></div>
   <label>Notes<textarea name="notes">${esc(s.notes || '')}</textarea></label>
   <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn p">Enregistrer</button>${isNew ? '' : '<button type="button" class="btn ghost" id="sfdel">Supprimer</button>'}</div></form>`, pn => {
    hydrate(pn); const fm = $('#sf', pn);
    $('#sfst', pn).onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; s.rating = +b.dataset.r === s.rating ? 0 : +b.dataset.r; $('#sfst', pn).innerHTML = stars(); };
    $('#sfcam', pn).onclick = async () => { const id = await pickPhoto(); if (id) { s.qr = id; $('#sfph', pn).dataset.ph = id; hydrate(pn); } };
    fm.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(fm)); if (!d.shop.trim()) return toast('Nom de boutique requis');
      Object.assign(s, d, {fav: !!d.fav, shipBE: !!d.shipBE, shipNE: !!d.shipNE, updated: Date.now()}); const i = S.suppliers.findIndex(x => x.id === s.id); i < 0 ? S.suppliers.unshift(s) : S.suppliers[i] = s;
      save('suppliers'); closeSheet(); route(); toast('Vendeur enregistré'); };
    $('#sfdel', pn)?.addEventListener('click', () => confirmSheet(`Supprimer ce vendeur ?${linked.length ? ` Ses prix restent sur ${linked.length} produit${linked.length > 1 ? 's' : ''}, avec son nom.` : ''}`, 'Supprimer', () => {
      S.products.forEach(p => { if (Array.isArray(p.offers)) p.offers = p.offers.map(o => o.sup === s.id ? {...o, sup: '', txt: s.shop} : o); if (p.sup === s.id) { p.sup = ''; p.shop = s.shop; } });
      S.suppliers = S.suppliers.filter(x => x.id !== s.id); if (s.qr) DB.del('photos', s.qr); save('suppliers'); save('products'); route(); }));
  });
});

// Lecture seule (carnet de référence consulté avec accès) : champs figés, boutons d'écriture masqués
function roForm(pn) { if (ACL.edit) return; $$('input,select,textarea', pn).forEach(e => { e.disabled = true; }); $$('form button:not([data-close]):not([data-popen])', pn).forEach(b => { b.hidden = true; }); $$('.offh button,#pfcam,#pflib,#pfrm,#sfcam,#pfaddo,.gx', pn).forEach(b => { b.hidden = true; }); $('.bar2 h3', pn)?.insertAdjacentHTML('beforeend', ' <span class="tag">Lecture seule</span>'); }
const productForm = (...a) => { productForm0(...a); if ($('#pf', pane)) roForm(pane); };
const supForm = (...a) => { supForm0(...a); if ($('#sf', pane)) roForm(pane); };

/* ---------- BUDGET ---------- */
RENDER.budget = () => {
  const B = S.budget, eng = engagedEUR(), sp = spentEUR(), all = eng + sp, rem = B.total ? B.total - all : null, dl = daysLeft();
  $('#bhead').innerHTML = `<div class="fx"><label class="small muted" style="font-weight:600">Budget total du voyage (€)<input id="btot" type="number" inputmode="decimal" step="any" min="0" value="${B.total ?? ''}" placeholder="À définir"></label><button class="btn" id="bsave">OK</button></div>
   <div style="margin-top:18px"><span class="small muted">${B.total ? 'Solde restant' : 'Total dépensé'}</span><div class="big" style="color:${rem !== null && rem < 0 ? 'var(--accent)' : 'inherit'}">${fmt(B.total ? rem : all)} €</div><div class="muted" style="margin-top:4px">${fmt(toCNY(B.total ? rem : all), 0)} ¥${B.total && dl ? ` · ${fmt(rem / dl)} € (${fmt(toCNY(rem / dl), 0)} ¥) par jour sur ${dl} jour${dl > 1 ? 's' : ''}` : ''}</div>
   ${B.total ? `<div class="bar" style="height:10px"><i style="width:${Math.min(100, all / B.total * 100)}%"></i></div><p class="small muted" style="margin-top:6px">${fmt(eng)} € engagés + ${fmt(sp)} € sur place = ${fmt(all)} € sur ${fmt(B.total)} €</p>` : '<p class="small muted" style="margin-top:6px">Indique ton budget total pour voir le solde et le montant par jour.</p>'}</div>`;
  $('#bsave').onclick = () => { const v = parseFloat($('#btot').value); S.budget.total = v > 0 ? v : null; save('budget'); RENDER.budget(); toast('Budget enregistré'); };
  const byCat = BUDGET_CATS.map(c => [c, S.budget.exps.filter(e => e.cat === c).reduce((s, e) => s + toEUR(+e.amount, e.cur), 0)]);
  const mx = Math.max(1, ...byCat.map(x => x[1]));
  const byDay = S.days.map(d => [d.t, S.budget.exps.filter(e => e.date === d.d).reduce((s, e) => s + toEUR(+e.amount, e.cur), 0)]);
  $('#bcats').innerHTML = `<h3>Par catégorie</h3>${byCat.map(([c, v]) => `<div class="catrow"><span>${c}</span><div class="bar"><i style="width:${v / mx * 100}%"></i></div><span class="price small">${fmt(v)} €<br><span class="muted">${fmt(toCNY(v), 0)} ¥</span></span></div>`).join('')}
   <h3 style="margin-top:14px">Par jour</h3>${byDay.map(([d, v]) => `<div class="catrow"><span>${d}</span><div class="bar"><i style="width:${v / Math.max(1, ...byDay.map(x => x[1])) * 100}%;background:var(--gold)"></i></div><span class="price small">${fmt(v)} €</span></div>`).join('')}`;
  $('#bfx').innerHTML = `<h3>EUR ⇄ CNY</h3><p class="small muted" style="margin:4px 0 12px">${esc(B.rateSrc)} · mis à jour ${ago(B.rateAt)}</p>
   <div class="fx"><label class="small muted" style="font-weight:600">Taux (¥ pour 1 €)<input id="rate" type="number" inputmode="decimal" step="any" min="0" value="${B.rate}"></label><button class="btn" id="rateonline">Actualiser en ligne</button></div>
   <div class="two" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:12px"><label class="small muted" style="font-weight:600">Euros<input id="cvE" type="number" inputmode="decimal" step="any" placeholder="10"></label><label class="small muted" style="font-weight:600">Yuans<input id="cvC" type="number" inputmode="decimal" step="any" placeholder="${fmt(10 * B.rate, 0)}"></label></div>`;
  $('#rate').onchange = e => { const v = parseFloat(e.target.value); if (v > 0) { S.budget.rate = v; S.budget.rateAt = Date.now(); S.budget.rateSrc = 'Saisi manuellement'; save('budget'); RENDER.budget(); } };
  $('#rateonline').onclick = async () => { if (!navigator.onLine) return toast('Hors ligne : taux conservé'); syncing = true; netUI(); await fetchRate(false); syncing = false; netUI(); RENDER.budget(); };
  $('#cvE').oninput = e => { $('#cvC').value = e.target.value ? (+e.target.value * S.budget.rate).toFixed(2) : ''; };
  $('#cvC').oninput = e => { $('#cvE').value = e.target.value ? (+e.target.value / S.budget.rate).toFixed(2) : ''; };
  const ex = [...S.budget.exps].sort((a, b) => (b.date + b.ts).localeCompare(a.date + a.ts));
  $('#exps').innerHTML = ex.length ? ex.map(e => `<div class="row" style="align-items:center"><div class="grow"><b>${esc(e.note || e.cat)}</b><br><span class="small muted">${esc(e.cat)} · ${esc(S.days.find(d => d.d === e.date)?.t || e.date)}</span></div><div class="price">${e.cur === 'CNY' ? fmt(+e.amount) + ' ¥' : fmt(+e.amount) + ' €'}<br><span class="small muted">${e.cur === 'CNY' ? fmt(toEUR(+e.amount, 'CNY')) + ' €' : fmt(toCNY(+e.amount), 0) + ' ¥'}</span></div><button class="btn sm ghost" data-xdel="${e.id}" aria-label="Supprimer">${ic('trash', 16)}</button></div>`).join('') : '<div class="empty">Aucune dépense sur place pour l’instant.</div>';
  $('#engaged').innerHTML = TRIP.engaged.map(e => `<div class="row"><div class="grow">${esc(e.k)}</div><div class="price">${fmt(e.eur)} €<br><span class="small muted">${fmt(toCNY(e.eur), 0)} ¥</span></div></div>`).join('') + `<div class="row"><b class="grow">Total engagé</b><b class="price">${fmt(eng)} €</b></div>`;
  if (!ACL.edit) { $('#btot').disabled = true; $('#bsave').hidden = true; $$('#exps [data-xdel]').forEach(b => { b.hidden = true; }); }
  if (!ACL.edit && !ACL.rp) { $('#bhead').innerHTML = lockPanel('perso', null, ''); $('#bcats').innerHTML = '<h3>Budget</h3><p class="small muted" style="margin-top:6px">Solde, dépenses et réservations payées : infos perso, accès réservé. Le convertisseur reste libre.</p>'; $('#exps').innerHTML = '<div class="empty">Accès réservé.</div>'; $('#engaged').innerHTML = '<div class="empty">Accès réservé.</div>'; }
};
$('#exps').addEventListener('click', e => { const b = e.target.closest('[data-xdel]'); if (!b) return; confirmSheet('Supprimer cette dépense ?', 'Supprimer', () => { S.budget.exps = S.budget.exps.filter(x => x.id !== b.dataset.xdel); save('budget'); RENDER.budget(); }); });
$('#addexp').onclick = guard(() => {
  const td = szDate(), def = S.days.some(d => d.d === td) ? td : S.days[0].d;
  openSheet('Nouvelle dépense', `<form class="form" id="ef">
   <div class="two"><label>Montant<input name="amount" type="number" inputmode="decimal" step="any" min="0" required autofocus></label><label>Devise<select name="cur"><option>CNY</option><option>EUR</option></select></label></div>
   <p class="small muted" id="efc"></p>
   <label>Catégorie<select name="cat">${BUDGET_CATS.map(c => `<option>${c}</option>`).join('')}</select></label>
   <label>Jour<select name="date">${S.days.map(d => `<option value="${d.d}" ${d.d === def ? 'selected' : ''}>${esc(d.t)}</option>`).join('')}</select></label>
   <label>Note<input name="note" placeholder="Ex. nouilles halal, métro…"></label>
   <button class="btn p">Ajouter</button></form>`, pn => {
    const fm = $('#ef', pn), upd = () => { const a = +fm.amount.value; $('#efc', pn).textContent = a ? (fm.cur.value === 'CNY' ? `= ${fmt(a / S.budget.rate)} €` : `= ${fmt(a * S.budget.rate)} ¥`) : ''; };
    fm.amount.oninput = upd; fm.cur.onchange = upd;
    fm.onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(fm)); if (!(+d.amount > 0)) return toast('Montant invalide');
      S.budget.exps.push({...d, amount: +d.amount, id: uid(), ts: new Date().toISOString()}); save('budget'); closeSheet(); RENDER.budget(); toast('Dépense ajoutée'); };
  });
}, 'edit');

/* ---------- PROGRAMME ---------- */
function mergeDays(from) {
  for (const seed of DAYS) {
    const day = S.days.find(d => d.d === seed.d); if (!day) continue;
    if (from < 2) day.items = day.items.filter(i => !(i.k === 'Découverte de Shenzhen' && /^Lianhuashan Park pour la vue/.test(i.n || '')));
    for (let v = from + 1; v <= DAYS_V; v++) for (const k of DAYS_DROP[v] || []) day.items = day.items.filter(i => i.k !== k);
    for (const it of seed.items.filter(i => (i.v || 1) > from)) {
      if (day.items.some(i => i.k === it.k)) continue;
      const pos = day.items.findIndex(i => (i.at || '99') > it.at);
      day.items.splice(pos < 0 ? day.items.length : pos, 0, {...it, id: uid()});
    }
  }
}
let dayIx = Math.max(0, S.days.findIndex(d => d.d === szDate())), reorder = false;
const itRow = (it, i) => trLine(it) + (it.lk ? `<button class="row itr" data-access="${it.pv === 'perso' ? 'perso' : 'prospect'}"><span class="tm">${esc(it.at)}</span><span class="grow muted">${ic('lock', 14)} ${esc(it.k)}<span class="small d">Détail réservé</span></span></button>`
  : ACL.edit ? `<button class="row itr" data-ed="${i}"><span class="tm">${esc(it.at)}</span><span class="grow">${esc(it.k)}${it.pv && CL.admin ? ` <span class="tag ${it.pv === 'prospect' ? 'red' : 'ok'}">${it.pv === 'prospect' ? 'Prospection' : 'Perso'}</span>` : ''}${it.n ? `<span class="small muted d">${esc(it.n)}</span>` : ''}</span><span class="muted" aria-hidden="true">${ic('edit', 18)}</span></button>`
  : `<div class="row itr"><span class="tm">${esc(it.at)}</span><span class="grow">${esc(it.k)}${it.n ? `<span class="small muted d">${esc(it.n)}</span>` : ''}</span></div>`);
RENDER.itinerary = () => {
  if (dayIx >= S.days.length) dayIx = 0; if (!ACL.edit) reorder = false;
  $('#itsub').textContent = !ACL.edit ? 'Lecture seule. Crée ton carnet pour adapter le programme.' : CL.admin ? 'Touche une étape pour la modifier. Visibilité par étape : public, prospection ou perso.' : CL.user ? 'Touche une étape pour la modifier. Synchronisé avec ton compte.' : 'Touche une étape pour la modifier. Enregistré sur l’appareil.';
  $('#dayseg').innerHTML = S.days.map((d, i) => `<button data-i="${i}" class="${i === dayIx ? 'on' : ''}">${esc(d.t)}</button>`).join('');
  const d = S.days[dayIx];
  $('#dayitems').innerHTML = `<div class="row"><div class="grow"><b>${esc(d.h)}</b></div></div>` + (d.items.length ? d.items.map((it, i) => reorder
    ? `<div class="row itr"><span class="tm">${esc(it.at)}</span><span class="grow">${esc(it.k)}</span><span class="mv"><button class="btn sm ghost ico" data-mv="${i}" data-dir="-1" aria-label="Monter : ${esc(it.k)}" ${i ? '' : 'disabled'}>${ic('up', 18)}</button><button class="btn sm ghost ico" data-mv="${i}" data-dir="1" aria-label="Descendre : ${esc(it.k)}" ${i < d.items.length - 1 ? '' : 'disabled'}>${ic('down', 18)}</button></span></div>`
    : itRow(it, i)).join('') : '<div class="empty">Journée vide.</div>') + lastLine(d);
};
$('#itsort').onclick = () => { reorder = !reorder; const b = $('#itsort'); b.setAttribute('aria-pressed', String(reorder)); b.textContent = reorder ? 'Terminé' : 'Réorganiser'; RENDER.itinerary(); };
$('#dayseg').onclick = e => { const b = e.target.closest('button'); if (!b) return; dayIx = +b.dataset.i; RENDER.itinerary(); };
$('#dayitems').addEventListener('click', e => {
  const d = S.days[dayIx], m = e.target.closest('[data-mv]'), ed = e.target.closest('[data-ed]');
  if (m) { const i = +m.dataset.mv, j = i + +m.dataset.dir; [d.items[i], d.items[j]] = [d.items[j], d.items[i]]; save('days'); RENDER.itinerary(); $(`[data-mv="${j}"][data-dir="${m.dataset.dir}"]`)?.focus(); }
  if (ed) itemForm(d.items[+ed.dataset.ed]);
});
$('#additem').onclick = guard(() => itemForm(), 'edit');
function itemForm(it) {
  const d = S.days[dayIx], isNew = !it; it = it || {id: uid(), at: '', k: '', n: ''};
  openSheet(isNew ? 'Nouvelle activité' : 'Modifier', `<form class="form" id="if"><div class="two"><label>Heure<input name="at" type="time" value="${esc(it.at)}"></label><label>Jour<select name="day">${S.days.map((x, i) => `<option value="${i}" ${i === dayIx ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</select></label></div>
   <label>Activité<input name="k" value="${esc(it.k)}" required></label><label>Note<textarea name="n">${esc(it.n)}</textarea></label>
   <label>Trajet depuis l’étape précédente<input name="tr" value="${esc(it.tr || '')}" placeholder="≈ 20 min · L4 → Hongshan"></label>
   ${CL.admin ? `<label>Visibilité<select name="pv"><option value="">Public</option><option value="prospect" ${it.pv === 'prospect' ? 'selected' : ''}>Prospection (comptes autorisés)</option><option value="perso" ${it.pv === 'perso' ? 'selected' : ''}>Perso (comptes autorisés)</option></select></label><p class="small muted">Sans accès, l’étape apparaît comme « Prospection » ou « Temps personnel ».</p>` : ''}
   <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn p">Enregistrer</button>${isNew ? '' : '<button type="button" class="btn ghost" id="ifdel">Supprimer</button>'}</div></form>`, pn => {
    const fm = $('#if', pn);
    fm.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(fm)); if (!v.k.trim()) return;
      d.items = d.items.filter(x => x.id !== it.id); Object.assign(it, {at: v.at, k: v.k, n: v.n, tr: (v.tr || '').trim()}); if (!it.tr) delete it.tr; if (CL.admin) { if (v.pv) { it.pv = v.pv; it.pid = it.pid || it.id; } else { delete it.pv; } }
      const tgt = S.days[+v.day]; if (isNew || +v.day !== dayIx) { tgt.items.push(it); tgt.items.sort((a, b) => (a.at || '99').localeCompare(b.at || '99')); } else d.items.splice(Math.max(0, idxBefore), 0, it);
      dayIx = +v.day; save('days'); closeSheet(); RENDER.itinerary(); };
    const idxBefore = d.items.indexOf(it);
    $('#ifdel', pn)?.addEventListener('click', () => { d.items = d.items.filter(x => x.id !== it.id); save('days'); closeSheet(); RENDER.itinerary(); });
  });
}
$('#itreset').onclick = guard(() => confirmSheet('Revenir au programme d’origine ? Tes modifications seront perdues.', 'Réinitialiser', () => { S.days = MODE === 'own' && S.carnet && !S.carnet.ref ? shiftDays(refDays(), S.carnet.start, S.carnet.end) : seedDays(); if (CL.admin) tagPriv(); save('days'); RENDER.itinerary(); }), 'edit');

/* ---------- FOOD / NIGHT / ESSENTIALS ---------- */
const phrRow = p => `<div class="row" style="align-items:center"><div class="grow"><div style="font-size:20px;font-weight:600">${esc(p.zh)}</div><div class="small gold">${esc(p.py)}</div><div class="small muted">${esc(p.fr)}</div></div><button class="btn sm ghost" data-big="${esc(p.zh)}" data-py="${esc(p.py)}" aria-label="Afficher en grand">Montrer</button><button class="btn sm ghost" data-cp="${esc(p.zh)}" aria-label="Copier">${ic('copy', 16)}</button></div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-big]'); if (b) openSheet('À montrer', `<div style="text-align:center;padding:30px 0"><div style="font-size:clamp(40px,11vw,72px);font-weight:700;line-height:1.2">${esc(b.dataset.big)}</div><div class="gold" style="font-size:20px;margin-top:14px">${esc(b.dataset.py)}</div></div>`); });
RENDER.food = () => {
  $('#foodlist').innerHTML = FOOD.map(f => `<div class="row"><div class="grow"><b>${esc(f.k)}</b><div class="small" style="margin-top:2px">${esc(f.v)}</div><div style="margin-top:6px"><span class="tag ${/porc/i.test(f.tag) ? 'red' : ''}">${esc(f.tag)}</span></div></div></div>`).join('') + '<div class="row small muted">Prix réels : ajoute chaque repas dans Budget, catégorie Alimentation. Aucun prix n’est inventé ici.</div>';
  $('#foodphr').innerHTML = PHRASES.filter(p => p.g === 'Repas').map(phrRow).join('');
};
RENDER.nightlife = () => { $('#nightfull').innerHTML = NIGHT.map(nightRow).join('') + `<a class="row" href="#insolite" style="text-decoration:none"><div class="grow"><b>Spectacles gratuits vérifiés</b><div class="small muted" style="margin-top:2px">${INSOLITE.filter(x => ['cbd', 'talent', 'fountain', 'ohbay'].includes(x.id)).map(x => esc(x.s) + ' : ' + esc(x.when)).join(' · ')}</div></div>${ic('chev')}</a>`; };
let phrG = 'Repas';
RENDER.essentials = () => {
  const st = S.settings;
  $('#sos').innerHTML = SOS.map(s => `<a class="card" href="tel:${s.v}" style="text-decoration:none;display:grid;gap:2px"><span class="small muted">${esc(s.k)}</span><span style="font-size:30px;font-weight:800;color:var(--accent);line-height:1.1">${s.v}</span></a>`).join('');
  const A = [
    ...(ACL.edit || ACL.rp ? [['Hébergement', st.hostelZh || (ACL.edit ? 'À compléter dans Réglages' : '—'), st.hostelEn || (ACL.rp && PRIV.hostel?.en) || '']] : []),
    ['Aéroport', AIRPORT.zh, AIRPORT.en], ['Zone de repos', AIRPORT.rest, 'GTC niveau 1, à côté du point VTC zone B'],
    ['Huaqiangbei', '深圳市福田区华强北路', 'Huaqiangbei Road, Futian']
  ];
  $('#addr').innerHTML = A.map(([k, zh, en]) => `<div class="row" style="align-items:center"><div class="grow"><span class="small muted">${k}</span><div style="font-size:18px;font-weight:600">${esc(zh)}</div><div class="small muted">${esc(en)}</div></div>${/compléter/.test(zh) ? '<a class="btn sm" href="#reglages">Ajouter</a>' : `<button class="btn sm ghost" data-big="${esc(zh)}" data-py="${esc(en)}">Montrer</button>`}</div>`).join('');
  $('#airrest').innerHTML = AIRPORT.facts.map(f => `<div class="row"><div class="grow"><div style="display:flex;justify-content:space-between;gap:10px"><b>${esc(f.k)}</b>${conf(f.c)}</div><div class="small" style="margin-top:2px">${esc(f.v)}</div>${f.s ? `<div>${srcLink(f.s)}</div>` : ''}</div></div>`).join('');
  $('#ess').innerHTML = ESSENTIALS.map(g => `<div class="card"><h3>${esc(g.g)}</h3><ul style="margin:10px 0 0;padding-inline-start:18px;display:grid;gap:8px">${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('') + `<div class="card small">${srcLink('visa')}<br>${srcLink('visaEmb')}<br>${srcLink('card')}</div>`;
  $('#balms').innerHTML = BALMS.map(b => `<div class="row" style="align-items:center"><div class="grow"><div style="font-size:19px;font-weight:600">${esc(b.zh)}</div><div class="small gold">${esc(b.py)}</div><div class="small muted">${esc(b.fr)}</div></div><button class="btn sm ghost" data-big="${esc(b.zh)}" data-py="${esc(b.py)}">Montrer</button></div>`).join('')
    + `<div class="row"><div class="grow"><div style="font-size:18px;font-weight:600">我想买外用的止痛药膏，背痛和关节痛用的。有什么推荐？</div><div class="small gold">Wǒ xiǎng mǎi wàiyòng de zhǐtòng yàogāo, bèi tòng hé guānjié tòng yòng de. Yǒu shénme tuījiàn?</div><div class="small muted">Je cherche une pommade antidouleur à usage externe, pour le dos et les articulations. Que conseillez-vous ?</div></div><button class="btn sm ghost" data-big="我想买外用的止痛药膏，背痛和关节痛用的。有什么推荐？" data-py="Wǒ xiǎng mǎi wàiyòng de zhǐtòng yàogāo.">Montrer</button></div>`;
  $('#balmtips').innerHTML = BALM_TIPS.map(t => `<li>${esc(t)}</li>`).join('');
  $('#balmgo').onclick = () => goCat('Pharmacie & baumes');
  const G = [...new Set(PHRASES.map(p => p.g))];
  $('#phrseg').innerHTML = G.map(g => `<button data-g="${g}" class="${g === phrG ? 'on' : ''}">${g}</button>`).join('');
  $('#phr').innerHTML = PHRASES.filter(p => p.g === phrG).map(phrRow).join('');
};
$('#phrseg').onclick = e => { const b = e.target.closest('button'); if (!b) return; phrG = b.dataset.g; RENDER.essentials(); };

/* ---------- OFFLINE CENTER ---------- */
async function runChecks() {
  const out = [], add = (ok, k, v) => out.push({ok, k, v});
  const swOK = 'serviceWorker' in navigator;
  let reg = null; try { reg = swOK ? await navigator.serviceWorker.getRegistration() : null; } catch {}
  add(!!(reg && reg.active), 'Service worker', reg?.active ? 'Actif : l’app s’ouvre sans réseau.' : swOK ? 'Pas encore actif. Ouvre l’app une fois en ligne depuis l’adresse installée, puis relance.' : 'Non disponible dans cette fenêtre (aperçu claude.ai). Utilise la version installée.');
  if ('caches' in window && reg) { try { const c = await caches.open((await caches.keys()).find(k => k.startsWith('szcc-')) || 'none'); const miss = []; for (const a of ASSETS) if (!(await c.match(a))) miss.push(a); for (const a of [LEAF.js[0], LEAF.css[0]]) if (!(await c.match(a))) miss.push('Leaflet (' + a.split('/').pop() + ')'); add(!miss.length, 'Fichiers de l’app', miss.length ? 'Manquants : ' + miss.join(', ') : `${ASSETS.length} fichiers en cache (interface, données, icônes).`); } catch { add(false, 'Fichiers de l’app', 'Cache illisible.'); } }
  else add(false, 'Fichiers de l’app', 'Cache indisponible ici.');
  try { await DB.put('kv', '__t', 1); const ok = (await DB.get('kv', '__t')) === 1; await DB.del('kv', '__t'); add(ok && DB.ok, 'Base locale (IndexedDB)', DB.ok ? 'Lecture et écriture OK.' : 'Indisponible : données en mémoire seulement, perdues à la fermeture.'); } catch { add(false, 'Base locale (IndexedDB)', 'Erreur d’écriture.'); }
  try { const p = navigator.storage?.persist ? await navigator.storage.persist() : false; add(p, 'Stockage persistant', p ? 'Accordé : le système ne videra pas tes données.' : 'Non accordé. Sur iPhone, installer l’app sur l’écran d’accueil protège les données.'); } catch { add(false, 'Stockage persistant', 'Non disponible.'); }
  try { const e = await navigator.storage?.estimate(); if (e) add(true, 'Espace utilisé', `${fmt(e.usage / 1048576, 1)} Mo sur ${fmt(e.quota / 1048576, 0)} Mo disponibles.`); } catch {}
  const ph = [...S.products.flatMap(photosOf), ...S.suppliers.map(s => s.qr)].filter(Boolean); let bad = 0; for (const id of ph) { try { if (!(await DB.get('photos', id))) bad++; } catch { bad++; } }
  add(!bad, 'Photos', ph.length ? `${ph.length - bad}/${ph.length} photos lisibles hors ligne.` : 'Aucune photo pour l’instant.');
  add(!!S.budget.rateAt, 'Taux de change', S.budget.rateAt ? `1 € = ${S.budget.rate} ¥, ${ago(S.budget.rateAt)}.` : 'Jamais actualisé : touche « Actualiser en ligne » dans Budget avant de partir.');
  add(!!S.weather, 'Météo', S.weather ? `Dernière prévision ${ago(S.weather.at)}.` : 'Aucune prévision enregistrée (facultatif).');
  add(true, 'Contenu du guide', `${addrAll().length} adresses dans ${DISTRICTS.length} quartiers, ${INSOLITE.length} curiosités, ${VUES.length} points de vue, ${ROUTES.length} trajets, ${PHRASES.length} phrases : intégrés à l’app.`);
  try { const D = await mapData(); add(true, 'Carte hors ligne', `OpenStreetMap : ${D.metro.length} lignes de métro, ${D.st.length} stations, rues et parcs. ${SHOPS.filter(x => x.ll).length} adresses placées.`); } catch { add(false, 'Carte hors ligne', 'Non chargée : ouvre l’onglet Carte une fois en ligne.'); }
  if (ACL.edit) add(!!S.settings.hostelZh, 'Adresse de l’hébergement en chinois', S.settings.hostelZh ? 'Renseignée.' : 'À compléter dans Réglages (depuis ta confirmation de réservation).');
  add(!!CL.user, 'Compte', CL.user ? `${CL.user.email}${MODE === 'own' ? ` · synchronisé ${ago(LS.get('szcc-synced', 0))}` : ''}` : 'Non connecté : le carnet reste sur cet appareil.');
  const sa = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  add(!!sa, 'Installée sur l’écran d’accueil', sa ? 'Oui.' : 'Non : Safari → Partager → « Sur l’écran d’accueil ».');
  return out;
}
$('#prep').onclick = async () => {
  const b = $('#prep'); b.disabled = true; b.textContent = 'Vérification…';
  if (navigator.onLine) { syncing = true; netUI(); await Promise.allSettled([fetchRate(true), fetchWeather(), (async () => { try { const r = await navigator.serviceWorker?.getRegistration(); r?.active?.postMessage('precache'); await new Promise(r => setTimeout(r, 600)); } catch {} })()]); syncing = false; netUI(); }
  const R = await runChecks(), ok = R.filter(r => r.ok).length;
  $('#checks').innerHTML = `<div class="row"><b class="grow">${ok}/${R.length} points prêts</b><span class="tag ${ok === R.length ? 'ok' : 'warn'}">${ok === R.length ? 'Prêt pour le mode avion' : 'À finaliser'}</span></div>` + R.map(r => `<div class="row"><span class="tag ${r.ok ? 'ok' : 'warn'}" style="min-width:2.6em;text-align:center">${r.ok ? 'OK' : '!'}</span><div class="grow"><b>${esc(r.k)}</b><div class="small muted">${esc(r.v)}</div></div></div>`).join('');
  b.disabled = false; b.textContent = 'PRÉPARER MON VOYAGE HORS LIGNE';
};
const blobToData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
async function exportJSON() {
  const photos = {}; for (const k of await DB.keys('photos')) { const b = await DB.get('photos', k); if (b) photos[k] = await blobToData(b); }
  return JSON.stringify({app: 'shenzhen-command-center', v: 1, at: new Date().toISOString(), data: Object.fromEntries(KEYS.map(k => [k, S[k]])), photos});
}
$('#exp').onclick = guard(async () => { const j = await exportJSON(); try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], {type: 'application/json'})); a.download = `shenzhen-carnet-${szDate()}.json`; document.body.append(a); a.click(); a.remove(); $('#expmsg').textContent = `Export lancé (${fmt(j.length / 1048576, 2)} Mo). Si rien ne se passe, utilise « Copier le JSON ».`; } catch { $('#expmsg').textContent = 'Téléchargement bloqué ici : utilise « Copier le JSON ».'; } }, 'edit');
$('#expcopy').onclick = guard(async () => { copy(await exportJSON()); }, 'edit');
const importJSON = guard(async function (txt) {
  let o; try { o = JSON.parse(txt); } catch { return toast('JSON invalide'); }
  if (o.app !== 'shenzhen-command-center' || !o.data) return toast('Ce fichier ne vient pas de cette app');
  confirmSheet('Remplacer les données actuelles par celles du fichier ?', 'Importer', async () => {
    for (const k of KEYS) if (o.data[k] !== undefined) { S[k] = o.data[k]; await saveNow(k); if (SYNC.includes(k)) { STAMPS[k] = Date.now(); queuePush(k); } } await DB.put('kv', 'stamps', STAMPS);
    for (const [k, d] of Object.entries(o.photos || {})) { try { await DB.put('photos', k, await (await fetch(d)).blob()); } catch {} }
    photoURL.clear(); if (CL.admin) tagPriv(); applyPriv(); $('#expmsg').textContent = 'Import terminé.'; toast('Import terminé'); route();
  });
}, 'edit');
$('#imp').onchange = async e => { const f = e.target.files[0]; if (f) importJSON(await f.text()); e.target.value = ''; };
$('#imppaste').onclick = () => importJSON($('#imptxt').value);

/* ---------- RÉGLAGES ---------- */
const TODO = [
  'Lever du soleil samedi : horaire du premier métro L4 à Hongshan le week-end (06:14 en semaine) et météo de la veille.',
  'Oiseaux vendredi matin : heure de la marée basse (prévisions de l’Observatoire météo de Shenzhen).',
  'Spectacle de lumière : réserver la place du Civic Center (mini-programme WeChat) ou viser le sommet de Lianhuashan, sans réservation.',
  'Installer Meituan (美团外卖) avant le départ, inscription avec ton numéro étranger, carte liée via Alipay : nécessaire pour la livraison par drone.',
  'Vérifier que les drones ont repris après la pause de l’APEC (novembre 2026) et l’heure de fin du service du soir à Talent Park.',
  'Horaires de la boutique de robots EngineAI à UpperHills.',
  'Heure d’ouverture de l’enregistrement du vol de 04:00.',
  'Conditions d’accès de la zone de repos de l’aéroport (justificatif, sac).',
  'Itinéraires métro exacts et derniers trains dans l’app « Shenzhen Metro » ou Amap.',
  'Carte d’arrivée en Chine : papier ou en ligne.',
  'Frais Alipay et frais bancaires pour une carte étrangère.',
  'Coordonnées du consulat de Belgique compétent pour le Guangdong (site diplomatie.belgium.be).'
];
RENDER.reglages = () => {
  const st = S.settings, f = (n, l, ph) => `<label>${l}<input name="${n}" value="${esc(st[n] || '')}" placeholder="${esc(ph)}"></label>`;
  if (!ACL.edit) $('#setform').innerHTML = ACL.rp ? `<h3>Hébergement</h3><p style="margin-top:6px">${esc(st.hostelZh || '—')}</p><p class="small muted">${esc(st.hostelEn || PRIV.hostel?.en || '')}</p>` : `<p class="small muted" style="display:flex;gap:8px;align-items:center">${ic('lock', 16)} Hébergement et vols du carnet de référence : infos perso, accès réservé.</p>`;
  else $('#setform').innerHTML = `<form class="form" id="stf">${f('hostelZh', 'Adresse de l’hébergement en chinois', 'Copier depuis la réservation')}${f('hostelEn', 'Adresse de l’hébergement en anglais', '')}<div class="two">${f('flightOut', 'Vol aller (n°)', 'Ex. VJ…')}${f('flightBack', 'Vol retour (n°)', '')}</div>${f('checkout', 'Heure de check-out', 'Ex. 12:00')}<button class="btn p">Enregistrer</button></form>`;
  if (ACL.edit) $('#stf').onsubmit = e => { e.preventDefault(); Object.assign(S.settings, Object.fromEntries(new FormData(e.target))); save('settings'); toast('Réglages enregistrés'); };
  $('#eco').checked = !!S.settings.eco;
  $('#eco').onchange = e => { S.settings.eco = e.target.checked; LS.set('szcc-eco', e.target.checked); document.documentElement.classList.toggle('eco', S.settings.eco); save('settings'); toast(e.target.checked ? 'Économie activée' : 'Actualisation automatique activée'); };
  $('#todo').innerHTML = [...TODO, ...(ACL.prospect ? PRIV.todoP || [] : []), ...(ACL.rp ? PRIV.todoX || [] : [])].map(t => `<div class="row"><span class="tag warn">À vérifier</span><div class="grow">${esc(t)}</div></div>`).join('');
  $('#srcs').innerHTML = Object.values(SRC).map(s => `<a class="row" href="${s.u}" target="_blank" rel="noopener" style="text-decoration:none"><span class="grow small">${esc(s.t)}</span>${ic('chev', 16)}</a>`).join('');
};
$('#wipe').onclick = guard(() => confirmSheet((CL.user ? 'Effacer les données de cet appareil ? Ton carnet reste dans ton compte et revient à la prochaine connexion.' : 'Effacer produits, vendeurs, dépenses, souhaits, photos et réglages de cet appareil ? Exporte d’abord si besoin.'), 'Tout effacer', async () => { await DB.clear('kv'); await DB.clear('photos'); location.reload(); }), 'edit');

/* ---------- RAMÈNE-MOI : adresse en chinois + métro le plus proche ---------- */
const hostelInfo = () => { const own2 = MODE === 'own' && S.carnet && !S.carnet.ref; const st = S.settings || {};
  if (own2) return st.hostelZh ? {zh: st.hostelZh, en: st.hostelEn || '', ll: null, metro: ''} : null;
  if (CL.admin || ACL.rp) { const h = PRIV.hostel || {}; const zh = h.zh || st.hostelZh; return zh ? {zh, en: h.en || st.hostelEn || '', ll: h.ll || null, metro: h.metro || ''} : null; }
  return null; };
function nearestStation(lat, lng) { if (!MD) return null; let best = null; for (const s of MD.st) { const k = (s[0] - lat) ** 2 + ((s[1] - lng) * Math.cos(lat * Math.PI / 180)) ** 2; if (!best || k < best.k) best = {k, s}; } return best && {zh: best.s[2], en: best.s[3], lines: best.s[4], km: Math.sqrt(best.k) * 111}; }
function routeHome(st, goal) {
  const target = goal || [22.62458, 114.01839], dest = nearestStation(target[0], target[1]); if (!st || !dest) return '';
  const common = st.lines.filter(l => dest.lines.includes(l));
  if (st.zh === dest.zh) return 'Tu es déjà à la bonne station.';
  if (common.length) return `Ligne ${common[0]} directe jusqu’à ${dest.en} (${dest.zh}).`;
  let tr = null; for (const s of MD.st) { const a = s[4].find(l => st.lines.includes(l)), b = s[4].find(l => dest.lines.includes(l)); if (a && b) { const k = (s[0] - st.lat) ** 2 + (s[1] - st.lng) ** 2; if (!tr || k < tr.k) tr = {k, s, a, b}; } }
  return tr ? `Ligne ${tr.a} jusqu’à ${tr.s[3]} (${tr.s[2]}), puis ligne ${tr.b} jusqu’à ${dest.en} (${dest.zh}).` : `Rejoins une station de la ligne ${dest.lines.join(' ou ')}.`;
}
function takeMe() {
  const h = hostelInfo(); if (!h) return ACL.edit ? (location.hash = 'reglages') : accessSheet('perso');
  openSheet('Ramène-moi', `<p class="small muted">Montre cet écran au chauffeur (taxi ou DiDi) :</p><div class="bigzh" lang="zh">${esc(h.zh)}</div>${h.metro ? `<p style="margin-top:10px">${ic('metro', 16)} ${esc(h.metro)}</p>` : ''}
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-copy="${esc(h.zh)}">Copier l’adresse</button>${h.ll ? mapLinks(h.ll, h.zh) : ''}</div>
   <div class="card" style="margin-top:14px" id="tmroute"><b>En métro depuis ici</b><p class="small muted" style="margin-top:4px">Recherche de ta position…</p></div>`, pn => {
    $('[data-copy]', pn).onclick = () => copy(h.zh);
    const box = $('#tmroute', pn), fail = m => { box.innerHTML = `<b>En métro depuis ici</b><p class="small muted" style="margin-top:4px">${esc(m)} Station de l’auberge : Hongshan (红山), lignes 4 et 6.</p>`; };
    if (!navigator.geolocation) return fail('Position indisponible.');
    navigator.geolocation.getCurrentPosition(async p => { try { await mapData(); } catch {} const {latitude: la, longitude: lo} = p.coords, st = nearestStation(la, lo); if (!st) return fail('Carte pas encore chargée.'); st.lat = la; st.lng = lo;
      const goal = h.ll || [22.62458, 114.01839], km = Math.hypot((goal[0] - la) * 111, (goal[1] - lo) * 111 * Math.cos(la * Math.PI / 180)), min = Math.round(km / 0.55 + 12);
      box.innerHTML = `<b>En métro depuis ici</b><p style="margin-top:6px">Station la plus proche : <b>${esc(st.en)}</b> <span lang="zh">${esc(st.zh)}</span> (ligne${st.lines.length > 1 ? 's' : ''} ${st.lines.join(', ')}), à ≈ ${Math.max(1, Math.round(st.km * 1000 / 80))} min à pied.</p><p style="margin-top:6px">${esc(routeHome(st, goal))}</p><p class="small muted" style="margin-top:6px">Trajet total ≈ ${min} min (estimation). ${new Date().getHours() >= 22 ? 'Après 23:00, prends un taxi ou DiDi avec l’adresse ci-dessus.' : ''}</p>`;
    }, () => fail('Position refusée ou indisponible.'), {enableHighAccuracy: false, timeout: 8000, maximumAge: 120000});
  });
}
$('#takeme').onclick = takeMe;

/* ---------- INTRO : Chine ---------- */
const ivIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); ivIO.unobserve(e.target); } }), {rootMargin: '0px 0px -10% 0px'}) : null;
const fmtD = d => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', {day: 'numeric', month: 'short', timeZone: 'UTC'});
const cityArt = `<svg viewBox="0 0 400 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="250" cy="112" r="20" fill="#FF7A45"/><path fill="#0B1C38" d="M0 130V100h30V84h14v46h16V70h18v60h14V56l8-24 8 24v74h18V78h16v52h20V40l6-14 6 14v90h18V64h20v66h16V86h22v44h24V60q12-30 24 0v70h18V90h20v40h26V74h18v56H400v0z"/><rect y="118" width="400" height="12" fill="#050E1E"/></svg>`;
RENDER.chine = () => {
  if (!$('#pts').childElementCount) $('#pts').innerHTML = CHINA_PTS.map((p, i) => `<div class="pt rv" style="transition-delay:${i * 60}ms"><b>${esc(p.k)}</b><h3>${esc(p.t)}</h3><p>${esc(p.d)}</p></div>`).join('');
  const sz = CITIES[0], now = szDate(), st = now < sz.start ? `Dans ${Math.ceil((Date.parse(sz.start) - Date.parse(now)) / 864e5)} j` : now <= sz.end ? 'En cours' : 'Terminé';
  const nAct = refDays().reduce((s, d) => s + d.items.length, 0), nPl = PLACES.length + VUES.length + INSOLITE.length;
  const nProd = MODE === 'ref' ? (ACL.scout ? S.products.length : pubN('products')) : (CL.admin ? S.products.length : pubN('products'));
  const mine = MODE === 'own' && S.carnet && !S.carnet.ref ? S.carnet : (MINE || null);
  $('#cities').innerHTML = `<a class="city rv" href="#home" data-open-ref><div class="art2">${cityArt}</div><div class="bd"><span class="zh2" lang="zh">${esc(sz.zh)} · ${esc(sz.tag)}</span><b class="n">${esc(sz.n)}</b><span class="muted">${fmtD(sz.start)} → ${fmtD(sz.end)} 2026 · <span class="tag ${st === 'En cours' ? 'red' : 'b'}">${st}</span></span>
     <div class="st"><span><b>${nAct}</b>étapes</span><span><b>${nPl}</b>lieux</span><span><b>${nProd ?? '—'}</b>produits repérés</span></div><span class="btn p sm" style="justify-self:start;margin-top:6px">Ouvrir le carnet</span></div></a>`
    + (mine ? `<a class="city mine rv" href="#home" data-open-own><div class="art2">${cityArt}</div><div class="bd"><span class="zh2">Mon carnet</span><b class="n">${esc(mine.title)}</b><span class="muted">${esc(mine.city)} · ${fmtD(mine.start)} → ${fmtD(mine.end)}</span><span class="btn sm" style="justify-self:start;margin-top:6px">Ouvrir mon carnet</span></div></a>` : '')
    + `<button class="city next rv" ${CL.admin ? 'disabled' : 'data-mycarnet'} style="font:inherit;color:inherit;cursor:pointer"><span class="plus" aria-hidden="true">+</span><b>${CL.admin ? 'Prochaine ville' : (mine ? 'Mon carnet' : 'Créer mon propre carnet')}</b><span class="small muted" style="max-width:24em">${CL.admin ? 'Elle s’ajoutera ici, à la suite de Shenzhen.' : 'Sur la base de Shenzhen : choisis tes dates, garde ce qui te plaît, ajoute ton programme.'}</span></button>`;
  $('#offcta').hidden = !!CL.user; $('#offask').hidden = !CL.user || CL.admin || SECS.every(x => CL.grants?.[x[0]]);
  $$('#v-chine .rv').forEach(e => ivIO ? ivIO.observe(e) : e.classList.add('in'));
};
let MINE = null;

/* ---------- CALENDRIER ---------- */
const CATC = {fun: ['Loisirs & découverte', 'var(--blue)'], sun: ['Soleil', '#E8892B'], food: ['Food', 'var(--gold)'], night: ['Soirée', '#7A4FD0'], move: ['Trajets', '#7B8AA0'], pro: ['Prospection', 'var(--accent)'], per: ['Perso', 'var(--ok)']};
function evCat(i) {
  if (i.pv === 'prospect') return 'pro'; if (i.pv === 'perso') return 'per';
  const k = `${i.k} ${i.n || ''}`.toLowerCase();
  if (/lever du soleil|coucher du soleil|aube/.test(k)) return 'sun';
  if (/déjeuner|dîner|repas|nouilles|manger|food/.test(k)) return 'food';
  if (/spectacle|de nuit|lumière|after dark/.test(k)) return 'night';
  if (/métro|vol |vol$|aéroport|immigration|atterrissage|check|enregistrement|réveil|attente|zone de repos|sortie/.test(k)) return 'move';
  return 'fun';
}
RENDER.calendrier = () => {
  const D = S.days, td = szDate(), all = D.flatMap(d => d.items), nLk = all.filter(i => i.lk).length;
  $('#calsub').textContent = `${D.length} jours · ${all.length} étapes${nLk ? ` · ${nLk} masquées (accès réservé)` : ''} · heure de Chine (UTC+8)`;
  const months = [...new Set(D.map(d => d.d.slice(0, 7)))];
  $('#calmonth').innerHTML = months.map(m => { const [y, mo] = m.split('-').map(Number), first = new Date(Date.UTC(y, mo - 1, 1)), pad = (first.getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return `<div class="mt">${first.toLocaleDateString('fr-FR', {month: 'long', year: 'numeric', timeZone: 'UTC'})}</div>${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span class="h">${x}</span>`).join('')}${'<span></span>'.repeat(pad)}${Array.from({length: n}, (_, k) => { const d = `${m}-${String(k + 1).padStart(2, '0')}`; return D.some(x => x.d === d) ? `<button data-cal="${d}" class="${d === td ? 'today' : ''}" aria-label="${fmtD(d)}">${k + 1}</button>` : `<span class="d">${k + 1}</span>`; }).join('')}`; }).join('');
  const used = new Set(all.map(evCat));
  $('#calleg').innerHTML = Object.entries(CATC).filter(([k]) => used.has(k)).map(([, [l, c]]) => `<span class="lgd" style="--c:${c}"><i></i>${l}</span>`).join('');
  $('#calgrid').innerHTML = D.map(d => `<article class="cday ${d.d === td ? 'now' : ''}" id="cal-${d.d}"><header><small>${fmtD(d.d)}${d.d === td ? ' · aujourd’hui' : ''}</small><b>${esc(d.t)}</b>${d.h ? `<div class="small" style="color:#D3DDEB">${esc(d.h)}</div>` : ''}</header>
    ${d.items.length ? d.items.map(i => { const c = CATC[evCat(i)][1]; return i.lk ? `<button class="cev lk" data-access="${i.pv === 'perso' ? 'perso' : 'prospect'}" style="width:100%;border:0;font:inherit;color:inherit;text-align:start;cursor:pointer"><time>${esc(i.at)}</time><div><div class="k">${ic('lock', 14)} ${esc(i.k)}</div><div class="n">Détail réservé</div>${i.tr ? `<div class="n trn">${ic('route', 12)} ${esc(i.tr)}</div>` : ''}</div></button>`
      : `<div class="cev" style="--c:${c}"><time>${esc(i.at)}</time><div><div class="k">${esc(i.k)}</div>${i.n ? `<div class="n">${esc(i.n)}</div>` : ''}${i.tr ? `<div class="n trn">${ic('route', 12)} ${esc(i.tr)}</div>` : ''}</div></div>`; }).join('') : '<div class="empty">Journée libre.</div>'}${d.last ? `<div class="lastm" style="margin:0;border-radius:0">${ic('metro', 16)}<span><b>Dernier transport</b> · ${esc(d.last)}</span></div>` : ''}</article>`).join('');
};
$('#calmonth').addEventListener('click', e => { const b = e.target.closest('[data-cal]'); if (b) $('#cal-' + b.dataset.cal)?.scrollIntoView({behavior: 'smooth', block: 'start'}); });
$('#calics').onclick = () => {
  const z = t => t.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), e = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const ev = S.days.flatMap(d => d.items.map((i, n) => { const a = atTime(d.d, i.at || '09:00'), nx = d.items[n + 1], b = nx?.at && nx.at > (i.at || '') ? atTime(d.d, nx.at) : new Date(a.getTime() + 3600e3);
    return `BEGIN:VEVENT\r\nUID:${d.d}-${n}-${(i.id || '').slice(0, 12)}@chine-voyages\r\nDTSTAMP:${z(new Date())}\r\nDTSTART:${z(a)}\r\nDTEND:${z(b)}\r\nSUMMARY:${e(i.k)}\r\n${i.n && !i.lk ? `DESCRIPTION:${e(i.n)}\r\n` : ''}END:VEVENT`; }));
  const txt = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Chine Voyages//FR\r\nCALSCALE:GREGORIAN\r\n${ev.join('\r\n')}\r\nEND:VCALENDAR\r\n`;
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], {type: 'text/calendar'})); a.download = 'carnet-chine.ics'; document.body.append(a); a.click(); a.remove(); toast(`${ev.length} étapes exportées`); } catch { copy(txt); }
};

/* ---------- ADRESSES : par quartier, rangées par domaine ---------- */
const DOMS = [['pro', 'Prospection', 'var(--accent)'], ['pause', 'Pauses et bibliothèques', 'var(--ok)'], ['fun', 'Loisirs & découverte', 'var(--blue)'], ['food', 'Food', 'var(--gold-ink)'], ['soir', 'Détente & soirée', '#7A4FD0']];
let adrQ = '', adrD = 'all';
const distOf = ll => ll ? DISTRICTS.reduce((a, d) => { const k = (d.ll[0] - ll[0]) ** 2 + (d.ll[1] - ll[1]) ** 2; return !a || k < a.k ? {id: d.id, k} : a; }, null).id : '';
const distOfZone = z => { const d = (zoneOf(z)?.d || '').toLowerCase().split(/[ /]/)[0]; return DISTRICTS.find(x => x.id === d.replace(/[’']/g, ''))?.id || ''; };
function addrAll() {
  const L = [], seen = new Set(), add = o => { const key = o.dom + (o.ll ? o.ll.join() : o.n); if (seen.has(key)) return; seen.add(key); L.push({...o, dist: o.dist || distOf(o.ll)}); };
  SHOPS.forEach(s => add({n: s.n, zh: s.zh.split('（')[0], ll: s.ll, dom: 'pro', s: `${zoneOf(s.z)?.n || ''} · ${s.cat.map(catShort).join(', ')}`, shop: s.id, dist: distOfZone(s.z) || distOf(s.ll)}));
  PLACES.forEach((p, i) => add({n: p.n, zh: p.zh, ll: p.ll, dom: 'fun', s: `${p.g} · ${p.price}`, map: 'place:' + i}));
  VUES.forEach(v => add({n: v.n, zh: v.zh, ll: v.ll, dom: 'fun', s: `Point de vue · ${v.cost}`, map: 'view:' + v.id}));
  INSOLITE.forEach(x => add({n: x.n, zh: x.zh, ll: x.ll, dom: x.id === 'drone' ? 'food' : ['cbd', 'ohbay', 'fountain', 'leds'].includes(x.id) ? 'soir' : 'fun', s: `${x.where} · ${x.cost}`, map: 'ins:' + x.id}));
  NIGHT.forEach((x, i) => add({n: x.n, zh: x.zh, ll: x.ll, dom: x.dom || 'soir', s: `${x.m} · ${x.h}`, night: i}));
  PAUSES.forEach(x => add({n: x.n, zh: x.zh, ll: x.ll, dom: 'pause', s: `${x.h} · ${x.m}`, map: 'pause:' + x.id}));
  return L;
}
$('#adrq').oninput = e => { adrQ = e.target.value.toLowerCase(); RENDER.adresses(); };
$('#adrdom').onclick = e => { const b = e.target.closest('button'); if (b) { adrD = b.dataset.d; RENDER.adresses(); } };
RENDER.adresses = () => {
  const A = addrAll(), nPro = ACL.prospect ? SHOPS.length : pubN('shops');
  const L = A.filter(a => (adrD === 'all' || a.dom === adrD) && (!adrQ || [a.n, a.zh, a.s, DISTRICTS.find(d => d.id === a.dist)?.n].join(' ').toLowerCase().includes(adrQ)));
  $('#adrdom').innerHTML = [['all', 'Tous', ''], ...DOMS].map(([k, l]) => { const n = k === 'all' ? A.length : k === 'pro' && !ACL.prospect ? nPro : A.filter(a => a.dom === k).length; return `<button data-d="${k}" class="${k === adrD ? 'on' : ''}">${k === 'pro' && !ACL.prospect ? ic('lock', 14) + ' ' : ''}${l}${n ? ` <span class="muted">${n}</span>` : ''}</button>`; }).join('');
  $('#adrsub').textContent = `${A.length} adresses visibles dans ${new Set(A.map(a => a.dist)).size} quartiers${!ACL.prospect && nPro ? ` · ${nPro} adresses de prospection réservées` : ''}`;
  const lockBox = !ACL.prospect && (adrD === 'all' || adrD === 'pro') ? `<div class="alk" style="margin:0 0 14px">${ic('lock', 20)}<span class="grow">${nPro ? `<b>${nPro} adresses de prospection</b> (marchés, fournisseurs) : ` : 'Adresses de prospection : '}accès sur autorisation.</span><button class="btn sm p" data-access="prospect">${CL.user ? 'Demander' : 'Se connecter'}</button></div>` : '';
  const html = DISTRICTS.filter(d => L.some(a => a.dist === d.id)).map(d => { const Z = L.filter(a => a.dist === d.id);
    return `<article class="adist"><header><div><h3>${esc(d.n)}</h3><div class="small muted">${esc(d.d)}</div></div><span class="zh" lang="zh">${esc(d.zh)}</span></header>
    ${DOMS.filter(([k]) => Z.some(a => a.dom === k)).map(([k, l, c]) => `<div class="adom" style="--c:${c}"><i></i>${l}</div>${Z.filter(a => a.dom === k).sort((a, b) => a.n.localeCompare(b.n, 'fr')).map(a => `<button class="arow" ${a.shop ? `data-s2="${a.shop}"` : a.map ? `data-onmap="${a.map}"` : `data-night="${a.night}"`}><span><b>${esc(a.n)}</b> <span class="small muted" lang="zh">${esc(a.zh)}</span><br><span class="s">${esc(a.s)}</span></span><span class="muted" aria-hidden="true">${ic(a.map || a.shop ? 'pin' : 'chev', 18)}</span></button>`).join('')}`).join('')}</article>`; }).join('');
  $('#adrlist').innerHTML = lockBox + (html || '<div class="empty">Aucune adresse.</div>');
};
$('#adrlist').addEventListener('click', e => { const s = e.target.closest('[data-s2]'); if (s) shopSheet(s.dataset.s2); const n = e.target.closest('[data-night]'); if (n) { const x = NIGHT[+n.dataset.night]; openSheet(x.n, `<div class="list">${nightRow(x)}</div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${mapLinks(x.ll, x.zh)}</div>`); } });

/* ---------- LISTE DE SOUHAITS ---------- */
let wishF = 'all';
const WHEN = {avant: 'Avant le départ', place: 'Sur place'};
$('#wishf').onclick = e => { const b = e.target.closest('button'); if (b) { wishF = b.dataset.f; RENDER.souhaits(); } };
RENDER.souhaits = () => {
  if (!ACL.edit && !ACL.rp) { $('#wishsub').textContent = 'Liste personnelle'; $('#wishf').innerHTML = ''; $('#wishlist').innerHTML = lockPanel('perso', null, ''); return; }
  const W = S.wish || [], n = f => W.filter(f).length;
  $('#wishf').innerHTML = [['all', 'Tous', () => true], ['avant', 'Avant le départ', w => w.when === 'avant' && !w.done], ['place', 'Sur place', w => w.when !== 'avant' && !w.done], ['done', 'Achetés', w => w.done]].map(([k, l, f]) => `<button data-f="${k}" class="${k === wishF ? 'on' : ''}">${l} <span class="muted">${n(f)}</span></button>`).join('');
  const tot = W.filter(w => !w.done && +w.price > 0).reduce((s, w) => s + toEUR(+w.price * (+w.qty || 1), w.cur || 'CNY'), 0);
  $('#wishsub').textContent = `${W.length} souhait${W.length > 1 ? 's' : ''} · ${n(w => w.done)} acheté${n(w => w.done) > 1 ? 's' : ''}${tot ? ` · reste ≈ ${fmt(tot, 0)} € (${fmt(toCNY(tot), 0)} ¥)` : ''}`;
  const L = W.filter(w => wishF === 'all' || (wishF === 'done' ? w.done : !w.done && (wishF === 'avant' ? w.when === 'avant' : w.when !== 'avant'))).sort((a, b) => (a.done - b.done) || (b.created || 0) - (a.created || 0));
  $('#wishlist').innerHTML = L.length ? `<div class="wgrid">${L.map(w => { const p = w.prod && S.products.find(x => x.id === w.prod); return `<div class="wcard ${w.done ? 'done' : ''}"><div class="thumb" data-ph="${esc(w.photo || '')}">${w.photo ? '' : ic('souhaits', 26)}</div>
    <div><button style="all:unset;cursor:pointer;display:block" data-wopen="${w.id}"><b class="nm">${esc(w.name)}</b>${+w.qty > 1 ? ` <span class="muted">× ${+w.qty}</span>` : ''}<br><span class="small muted">${esc(WHEN[w.when] || 'Sur place')}${+w.price > 0 ? ` · ${fmt(+w.price, w.cur === 'EUR' ? 2 : 0)} ${w.cur === 'EUR' ? '€' : '¥'}` : ''}</span>${w.note ? `<br><span class="small">${esc(w.note)}</span>` : ''}</button>
    <div class="acts">${ACL.edit ? `<label class="small" style="display:inline-flex;gap:6px;align-items:center;font-weight:600"><input type="checkbox" class="chk" data-wdone="${w.id}" ${w.done ? 'checked' : ''}> Acheté</label>` : ''}${p ? `<button class="tag b" style="border:0;cursor:pointer" data-popen="${p.id}">Scout : ${esc(p.name)}</button>` : ''}</div></div></div>`; }).join('')}</div>`
    : `<div class="empty">${W.length ? 'Rien dans ce filtre.' : 'Aucun souhait. Ajoute-les un par un, ou colle une liste depuis tes notes : chaque ligne devient une carte.'}</div>`;
  hydrate($('#wishlist'));
};
$('#wishlist').addEventListener('change', e => { const c = e.target.closest('[data-wdone]'); if (!c) return; const w = S.wish.find(x => x.id === c.dataset.wdone); if (w) { w.done = c.checked; w.doneAt = c.checked ? Date.now() : 0; save('wish'); RENDER.souhaits(); } });
$('#wishlist').addEventListener('click', e => { const o = e.target.closest('[data-wopen]'); if (o) wishForm(S.wish.find(x => x.id === o.dataset.wopen)); });
$('#addwish').onclick = () => wishForm();
// « - Chargeur GaN 65 W x2 120 ¥ » → nom, quantité, prix, devise
function parseWish(line) {
  let t = line.replace(/^\s*(?:[-*•·▪◦–—>]+|\d+\s*[.)\]-]|\[\s?[xX ]?\s?\])\s*/, '').trim(); if (!t) return null;
  const o = {name: t, qty: 1, price: '', cur: 'CNY'};
  const pm = t.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(€|eur(?:os?)?|¥|cny|rmb|yuans?|元)(?=\s|$)/i) || t.match(/(?:^|\s)(€|¥)\s*(\d+(?:[.,]\d+)?)(?=\s|$)/);
  if (pm) { const [num, cur] = /\d/.test(pm[1]) ? [pm[1], pm[2]] : [pm[2], pm[1]]; o.price = +num.replace(',', '.'); o.cur = /€|eur/i.test(cur) ? 'EUR' : 'CNY'; t = t.replace(pm[0], ' '); }
  const qm = t.match(/(?:^|\s)(?:x\s?(\d{1,3})|(\d{1,3})\s?x)(?=\s|$)/i); if (qm) { o.qty = +(qm[1] || qm[2]); t = t.replace(qm[0], ' '); }
  o.name = t.replace(/\s{2,}/g, ' ').replace(/[\s:–-]+$/, '').trim() || line.trim(); return o;
}
const splitWish = txt => txt.split(/\r?\n|;|(?<=\S)\s+[•·]\s+/).map(parseWish).filter(Boolean).slice(0, 200);
$('#wishpaste').onclick = guard(() => {
  openSheet('Coller une liste', `<form class="form" id="wpf"><label>Ta liste (une ligne = un souhait)<textarea name="t" rows="7" placeholder="- Écouteurs sans fil x2&#10;- Baume du tigre 25 ¥&#10;- Câble USB-C 100 W"></textarea></label>
   <label>Moment<select name="when"><option value="place">Sur place</option><option value="avant">Avant le départ</option></select></label>
   <div class="pcards" id="wprev"></div><button class="btn p" id="wpgo" disabled>Ajouter</button></form>`, pn => {
    const f = $('#wpf', pn), up = () => { const L = splitWish(f.t.value); $('#wprev', pn).innerHTML = L.map(w => `<div><span>${esc(w.name)}${w.qty > 1 ? ` <span class="muted">× ${w.qty}</span>` : ''}</span><span class="muted">${w.price ? fmt(w.price, w.cur === 'EUR' ? 2 : 0) + (w.cur === 'EUR' ? ' €' : ' ¥') : ''}</span></div>`).join(''); $('#wpgo', pn).disabled = !L.length; $('#wpgo', pn).textContent = L.length ? `Ajouter ${L.length} carte${L.length > 1 ? 's' : ''}` : 'Ajouter'; };
    f.t.oninput = up; setTimeout(() => f.t.focus(), 60);
    f.onsubmit = e => { e.preventDefault(); const L = splitWish(f.t.value); if (!L.length) return; const now = Date.now(); S.wish = [...L.map((w, i) => ({...w, id: uid(), when: f.when.value, created: now + L.length - i, done: false})), ...(S.wish || [])]; save('wish'); closeSheet(); RENDER.souhaits(); toast(`${L.length} souhait${L.length > 1 ? 's' : ''} ajouté${L.length > 1 ? 's' : ''}`); };
  });
}, 'edit');
const wishForm = function (w) {
  const ro = !ACL.edit, isNew = !w; if (isNew && ro) return accessSheet('edit');
  w = w ? {...w} : {id: uid(), name: '', when: 'place', qty: 1, price: '', cur: 'CNY', note: '', photo: '', prod: '', done: false, created: Date.now()};
  openSheet(isNew ? 'Nouveau souhait' : 'Souhait', `<form class="form" id="wf"><fieldset ${ro ? 'disabled' : ''} style="border:0;padding:0;margin:0;display:grid;gap:12px">
   <div style="display:flex;gap:12px;align-items:center"><div class="thumb" id="wfph" data-ph="${esc(w.photo)}" style="width:88px;height:88px">${w.photo ? '' : 'Photo'}</div>${ro ? '' : `<div style="display:grid;gap:8px"><button type="button" class="btn sm" id="wfcam">Photo (facultatif)</button>${w.photo ? '<button type="button" class="btn sm ghost" id="wfrm">Retirer</button>' : ''}</div>`}</div>
   <label>Article<input name="name" value="${esc(w.name)}" required maxlength="120"></label>
   <div class="two"><label>Moment<select name="when">${Object.entries(WHEN).map(([k, l]) => `<option value="${k}" ${w.when === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Quantité<input name="qty" type="number" min="1" step="1" inputmode="numeric" value="${esc(w.qty || 1)}"></label></div>
   <div class="two"><label>Prix estimé<input name="price" type="number" min="0" step="any" inputmode="decimal" value="${esc(w.price)}"></label><label>Devise<select name="cur"><option ${w.cur !== 'EUR' ? 'selected' : ''}>CNY</option><option ${w.cur === 'EUR' ? 'selected' : ''}>EUR</option></select></label></div>
   <label>Lien avec le Scout<select name="prod"><option value="">— Aucun —</option>${S.products.map(p => `<option value="${p.id}" ${w.prod === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
   <label>Note<textarea name="note" maxlength="500">${esc(w.note)}</textarea></label></fieldset>
   ${ro ? '' : `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn p">Enregistrer</button><button type="button" class="btn" id="wfscout">${w.prod ? 'Ouvrir la fiche Scout' : 'Créer la fiche Scout'}</button>${isNew ? '' : '<button type="button" class="btn ghost" id="wfdel">Supprimer</button>'}</div>`}</form>`, pn => {
    hydrate(pn); const f = $('#wf', pn);
    const read = () => { const v = Object.fromEntries(new FormData(f)); Object.assign(w, {name: v.name.trim(), when: v.when, qty: Math.max(1, +v.qty || 1), price: v.price === '' ? '' : +v.price, cur: v.cur, prod: v.prod, note: v.note.trim()}); };
    const put = () => { const i = S.wish.findIndex(x => x.id === w.id); i < 0 ? S.wish.unshift(w) : S.wish[i] = w; save('wish'); };
    $('#wfcam', pn)?.addEventListener('click', async () => { const id = await pickPhoto(); if (id) { w.photo = id; $('#wfph', pn).dataset.ph = id; hydrate(pn); } });
    $('#wfrm', pn)?.addEventListener('click', () => { w.photo = ''; $('#wfph', pn).innerHTML = 'Photo'; });
    f.onsubmit = e => { e.preventDefault(); read(); if (!w.name) return toast('Nom requis'); put(); closeSheet(); RENDER.souhaits(); toast('Souhait enregistré'); };
    $('#wfscout', pn)?.addEventListener('click', () => { read(); if (!w.name) return toast('Nom requis');
      if (!w.prod || !S.products.some(p => p.id === w.prod)) { const p = {id: uid(), name: w.name, cat: CATS[CATS.length - 1].k, sub: '', photo: w.photo, notes: w.note, offers: w.price ? [{sup: '', txt: '', price: w.cur === 'EUR' ? String(+(w.price * S.budget.rate).toFixed(2)) : String(w.price), moq: ''}] : [], created: Date.now(), fav: false}; S.products.unshift(p); w.prod = p.id; save('products'); toast('Fiche Scout créée'); }
      put(); closeSheet(); productForm(S.products.find(p => p.id === w.prod)); });
    $('#wfdel', pn)?.addEventListener('click', () => confirmSheet('Supprimer ce souhait ?', 'Supprimer', () => { S.wish = S.wish.filter(x => x.id !== w.id); save('wish'); RENDER.souhaits(); }));
  });
};

/* ---------- COMPTE ---------- */
const gIcon = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
async function gSign() {
  if (!CL.auth) return toast('Comptes indisponibles : ouvre l’app en ligne');
  const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'});
  try { await CL.auth.signInWithPopup(p); } catch (e) { if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(e.code)) { try { await CL.auth.signInWithRedirect(p); } catch (e2) { authErr(e2); } } else authErr(e); }
}
async function signOutAll() {
  if (MODE === 'own' && !navigator.onLine) return toast('Hors ligne : reconnecte-toi pour synchroniser avant de te déconnecter');
  confirmSheet(MODE === 'own' ? 'Se déconnecter ? Ton carnet reste dans ton compte ; il est retiré de cet appareil.' : 'Se déconnecter de cet appareil ?', 'Se déconnecter', async () => {
    if (MODE === 'own') { try { await pushDirty(); } catch {} await clearOwn(); }
    try { await DB.del('kv', 'refc'); } catch {} LS.del('szcc-acl'); LS.set('szcc-mode', 'ref');
    try { await CL.auth.signOut(); } catch {} history.replaceState(null, '', '#chine'); location.reload();
  });
}
async function verifiedNow() { try { await CL.auth.currentUser.reload(); await CL.auth.currentUser.getIdToken(true); await onUser(CL.auth.currentUser); toast(CL.auth.currentUser.emailVerified ? 'E-mail vérifié' : 'Pas encore vérifié : ouvre le lien reçu par e-mail'); } catch { toast('Réessaie en ligne'); } }
RENDER.compte = async () => {
  const box = $('#acctbox');
  if (!CL.sdk) { box.innerHTML = `<div class="sec"><div class="lockcta">${ic('compte', 28)}<p>${CL.ready ? 'Comptes indisponibles : ouvre l’app une fois en ligne pour charger la connexion.' : 'Chargement…'}</p></div></div>`; if (!CL.ready) setTimeout(() => location.hash === '#compte' && RENDER.compte(), 800); return; }
  if (!CL.user) {
    box.innerHTML = `<div class="sec authbox"><h2>Compte</h2><p class="muted" style="margin-top:8px">Sans compte : programme loisirs, carte, food, météo et « à ne pas manquer ». Avec un compte : ton propre carnet synchronisé entre téléphone et ordinateur, et la demande d’accès au Scout, aux fournisseurs et à la prospection.</p>
     <div style="display:grid;gap:12px;margin-top:18px"><button class="btn lg gbtn" id="gsign">${gIcon} Continuer avec Google</button>
     <div class="small muted" style="text-align:center">ou avec un e-mail</div>
     <form class="form" id="authf" autocomplete="on"><label>E-mail<input name="email" type="email" autocomplete="email" required></label><label>Mot de passe<input name="pw" type="password" autocomplete="current-password" minlength="6" required></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn p" value="in">Se connecter</button><button class="btn" value="up">Créer un compte</button><button type="button" class="btn ghost sm" id="pwreset">Mot de passe oublié</button></div>
      <p class="small" id="authmsg" role="alert" style="color:var(--accent);min-height:1.4em"></p></form></div></div>`;
    $('#gsign').onclick = gSign;
    const f = $('#authf'); let mode = 'in'; $$('button[value]', f).forEach(b => b.onclick = () => { mode = b.value; });
    f.onsubmit = async e => { e.preventDefault(); const em = f.email.value.trim(), pw = f.pw.value; $('#authmsg').textContent = '';
      try { if (mode === 'up') { const r = await CL.auth.createUserWithEmailAndPassword(em, pw); try { await r.user.sendEmailVerification(); } catch {} toast('Compte créé. Un lien de vérification arrive par e-mail.'); } else await CL.auth.signInWithEmailAndPassword(em, pw); } catch (er) { authErr(er); } };
    $('#pwreset').onclick = async () => { const em = f.email.value.trim(); if (!em) return toast('Indique ton e-mail'); try { await CL.auth.sendPasswordResetEmail(em); toast('E-mail de réinitialisation envoyé'); } catch (er) { authErr(er); } };
    return;
  }
  const u = CL.user, own = MODE === 'own', c = S.carnet, hasOwn = own ? !!c : !!(await DB.get('kv', 'carnet'));
  const pending = CL.req && !CL.admin && CL.req.secs?.some(s => !CL.grants?.[s]);
  box.innerHTML = `<div class="sec"><h2>Compte</h2></div>
   <div class="sec"><div class="card" style="display:flex;gap:12px;align-items:center"><span class="acct" style="width:52px;height:52px"><i style="width:48px;height:48px;font-size:18px">${esc((u.displayName || u.email || '?')[0].toUpperCase())}</i></span><div class="grow"><b>${esc(u.displayName || u.email)}</b><br><span class="small muted">${esc(u.email || '')}</span><br><span class="tag ${CL.admin ? 'red' : 'b'}">${CL.admin ? 'Admin' : 'Compte'}</span></div></div>
   ${!u.emailVerified && u.providerData.some(p => p.providerId === 'password') ? `<div class="card" style="margin-top:12px"><b>Vérifie ton e-mail</b><p class="small muted" style="margin-top:4px">${u.email?.toLowerCase() === ADMIN_EMAIL ? 'Les droits admin s’activent une fois l’e-mail vérifié.' : 'Un lien t’a été envoyé.'}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" id="vresend">Renvoyer le lien</button><button class="btn sm p" id="vdone">J’ai vérifié</button></div></div>` : ''}</div>
   ${CL.admin ? `<div class="sec"><a class="row card" href="#admin" style="text-decoration:none;align-items:center"><span class="gold">${ic('admin', 22)}</span><span class="grow"><b>Tableau admin</b><br><span class="small muted">Comptes, accès par section, demandes, contenu privé, notifications</span></span>${ic('chev')}</a></div>`
    : `<div class="sec"><header><h2>Accès au carnet de référence</h2></header><div class="list">${SECS.map(([k, l, d]) => `<div class="row" style="align-items:center"><div class="grow"><b>${esc(l)}</b><br><span class="small muted">${esc(d)}</span></div><span class="st2 ${CL.grants?.[k] ? 'ok' : 'no'}"><i></i>${CL.grants?.[k] ? 'Accordé' : CL.req?.secs?.includes(k) ? 'Demandé' : 'Fermé'}</span></div>`).join('')}</div>
     <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">${SECS.every(s => CL.grants?.[s[0]]) ? '' : `<button class="btn p" data-askaccess="">${pending ? 'Modifier ma demande' : 'Demander l’accès'}</button>`}${pending ? `<span class="small muted" style="align-self:center">Demande envoyée ${ago(CL.req.at)}.</span>` : ''}</div></div>`}
   ${CL.admin ? '' : `<div class="sec"><header><h2>Mon carnet</h2></header><div class="card" style="display:grid;gap:10px">${own && c ? `<div><b>${esc(c.title)}</b><br><span class="small muted">${esc(c.city)} · ${fmtD(c.start)} → ${fmtD(c.end)} · synchronisé avec ton compte</span></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="cedit">Modifier titre et dates</button><button class="btn sm ghost" id="creset">Réinitialiser</button><a class="btn sm ghost" href="#home" data-open-ref>Voir le carnet de référence</a></div>`
      : `<p class="small muted">Tu consultes le carnet de référence (Shenzhen). ${hasOwn ? 'Ton carnet perso est sur cet appareil.' : 'Crée ton propre carnet à partir de celui-ci : tes dates, ton programme, ton Scout.'}</p><div><button class="btn p sm" data-mycarnet>${hasOwn ? 'Ouvrir mon carnet' : 'Créer mon propre carnet'}</button></div>`}</div></div>`}
   <div class="sec"><header><h2>Rappels de voyage</h2></header><div class="card" style="display:grid;gap:10px"><p class="small muted">Un e-mail la veille de chaque jour à 20:00 (heure de Chine) avec le programme du lendemain, et un rappel 2 jours avant le départ. Envoyés à ${esc(u.email || '')}.</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm" id="remgo">Programmer les rappels</button><span class="small muted">${LS.get('szcc-rem', 0) ? 'Programmés ' + ago(LS.get('szcc-rem', 0)) : ''}</span></div></div></div>
   ${own ? `<div class="sec"><div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="grow small muted">Synchronisation : ${LS.get('szcc-synced', 0) ? ago(LS.get('szcc-synced', 0)) : 'pas encore'}${dirty.size ? ` · ${dirty.size} élément(s) en attente` : ''}</span><button class="btn sm" id="syncnow">Synchroniser</button></div></div>` : ''}
   <div class="sec"><button class="btn ghost" id="signout">Se déconnecter</button></div>`;
  $('#vresend')?.addEventListener('click', async () => { try { await u.sendEmailVerification(); toast('Lien renvoyé'); } catch (e) { authErr(e); } });
  $('#vdone')?.addEventListener('click', verifiedNow);
  $('#cedit')?.addEventListener('click', () => carnetForm(true));
  $('#creset')?.addEventListener('click', resetCarnet);
  $('#remgo').onclick = sendReminders;
  $('#syncnow')?.addEventListener('click', async () => { const ch = await pullOwn(); for (const k of SYNC) if (STAMPS[k]) dirty.add(k); await pushDirty(); if (ch) afterLoad(); applyPriv(); toast('Synchronisé'); RENDER.compte(); });
  $('#signout').onclick = signOutAll;
};

/* ---------- ADMIN ---------- */
const grantQ = {}; let grantT = 0;
RENDER.admin = async () => {
  const box = $('#adminbox');
  if (!CL.admin) { box.innerHTML = `<div class="sec"><div class="lockcta">${ic('lock', 28)}<p>Réservé à l’admin.</p><a class="btn p" href="#compte">Compte</a></div></div>`; return; }
  const P = S.priv, sp = splitDays(S.days), nP = Object.keys(sp.P).length, nX = Object.keys(sp.X).length;
  box.innerHTML = `<div class="sec"><h2>Admin</h2><p class="muted" style="margin-top:6px">Le carnet Shenzhen est ton carnet de référence : ce que tu modifies ici est ce que voient les comptes autorisés.</p></div>
   <div class="sec"><header><h2>Contenu privé</h2></header><div class="card" style="display:grid;gap:10px">
    ${P ? `<p><span class="st2 ok"><i></i>Chargé</span> · ${(P.shops || []).length} adresses de prospection · ${nP} étapes « Prospection » · ${nX} étapes perso</p>` : `<p><span class="st2 no"><i></i>Pas encore chargé</span></p><p class="small muted">Importe <b>contenu-prive.json</b> (livré à part, jamais sur GitHub). Tant qu’il manque, la version publique du programme n’est pas republiée.</p>`}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn sm ${P ? '' : 'p'}">Importer contenu-prive.json<input type="file" id="privf" accept="application/json,.json" hidden></label><button class="btn sm" id="pubnow" ${privReady() ? '' : 'disabled'}>Publier la version publique</button><button class="btn sm ghost" id="admsync">Synchroniser</button></div>
    <p class="small muted">Dans le Programme, chaque étape a une visibilité : Public, Prospection ou Perso. Les comptes sans accès voient « Prospection » ou « Temps personnel ».</p></div></div>
   <div class="sec"><header><h2>Notifications e-mail</h2></header><div class="card"><form class="form" id="hookf"><label>URL de l’application web Apps Script<input name="u" type="url" value="${esc(CL.hook)}" placeholder="https://script.google.com/macros/s/…/exec"></label><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm p">Enregistrer</button><button type="button" class="btn sm" id="hooktest" ${CL.hook ? '' : 'disabled'}>Envoyer un e-mail test</button></div></form></div></div>
   <div class="sec"><header><h2>Demandes d’accès</h2><span class="small muted" id="rqn"></span></header><div class="list" id="rqlist"><div class="empty">Chargement…</div></div></div>
   <div class="sec"><header><div><h2>Comptes</h2><p class="small muted" style="margin-top:4px">Glisse pour ouvrir ou fermer une section. Le compte reçoit un e-mail quand tu ouvres une section.</p></div></header><div class="list" id="ulist"><div class="empty">Chargement…</div></div></div>`;
  $('#privf').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) importPriv(await f.text()); };
  $('#pubnow').onclick = async () => { try { tagPriv(); await publishPub(true); toast('Version publique publiée'); } catch { toast('Publication impossible : réessaie en ligne'); } };
  $('#admsync').onclick = async () => { const ch = await pullOwn(); for (const k of SYNC) if (STAMPS[k]) dirty.add(k); await pushDirty(); if (ch) afterLoad(); applyPriv(); toast('Synchronisé'); RENDER.admin(); };
  $('#hookf').onsubmit = async e => { e.preventDefault(); const v = e.target.u.value.trim(); if (v && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(v)) return toast('URL attendue : https://script.google.com/macros/s/…/exec'); try { await CL.db.doc('meta/app').set({hook: v}, {merge: true}); CL.hook = v; LS.set('szcc-acl', {...LS.get('szcc-acl', {}), hook: v}); toast('Enregistré'); RENDER.admin(); } catch { toast('Enregistrement impossible'); } };
  $('#hooktest').onclick = async () => toast(await notify('test', {}) ? 'E-mail test envoyé : regarde ta boîte' : 'Envoi impossible');
  let users = [], grants = {}, reqs = [];
  try { const [a, b, c] = await Promise.all([CL.db.collection('users').get(), CL.db.collection('grants').get(), CL.db.collection('requests').get()]); users = a.docs.map(d => ({uid: d.id, ...d.data()})).filter(x => x.uid !== CL.user.uid); b.docs.forEach(d => { grants[d.id] = d.data(); }); reqs = c.docs.map(d => ({uid: d.id, ...d.data()})); } catch (e) { $('#ulist').innerHTML = `<div class="empty">Lecture impossible (${esc(e.code || 'réseau')}). Vérifie les règles Firestore.</div>`; $('#rqlist').innerHTML = ''; return; }
  const av = x => x.photo ? `<img src="${esc(x.photo)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : esc((x.name || x.email || '?')[0].toUpperCase());
  $('#rqn').textContent = reqs.length ? `${reqs.length} en attente` : '';
  $('#rqlist').innerHTML = reqs.length ? reqs.sort((a, b) => b.at - a.at).map(r => `<div class="urow"><div class="who"><span class="av">${esc((r.name || r.email || '?')[0].toUpperCase())}</span><div class="grow"><b>${esc(r.name || r.email)}</b><br><span class="small muted">${esc(r.email)} · ${ago(r.at)}</span></div></div>
    <div class="small">Demande : <b>${(r.secs || []).map(s => esc(SEC_N[s] || s)).join(', ')}</b></div>${r.msg ? `<div class="small muted">« ${esc(r.msg)} »</div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm p" data-rqok="${r.uid}">Accorder la demande</button><button class="btn sm ghost" data-rqno="${r.uid}">Refuser</button></div></div>`).join('') : '<div class="empty">Aucune demande.</div>';
  $('#ulist').innerHTML = users.length ? users.sort((a, b) => (b.last || 0) - (a.last || 0)).map(x => { const g = grants[x.uid] || {}; return `<div class="urow"><div class="who"><span class="av">${av(x)}</span><div class="grow"><b>${esc(x.name || x.email)}</b><br><span class="small muted">${esc(x.email)}${x.last ? ' · vu ' + ago(x.last) : ''}</span></div></div>
    <div class="tgl">${SECS.map(([k, l]) => `<label>${esc(l)}<input type="checkbox" role="switch" class="tgsw" data-g="${x.uid}" data-k="${k}" data-em="${esc(x.email)}" data-nm="${esc(x.name || '')}" ${g[k] ? 'checked' : ''} aria-label="${esc(l)} pour ${esc(x.email)}"></label>`).join('')}</div></div>`; }).join('') : '<div class="empty">Aucun autre compte pour l’instant. Partage le lien : les visiteurs créent un compte puis demandent l’accès.</div>';
  $('#ulist').onchange = async e => { const t = e.target.closest('[data-g]'); if (!t) return; t.disabled = true;
    try { await CL.db.doc(`grants/${t.dataset.g}`).set({[t.dataset.k]: t.checked, at: Date.now()}, {merge: true}); toast(`${SEC_N[t.dataset.k]} ${t.checked ? 'ouvert' : 'fermé'} pour ${t.dataset.em}`); if (t.checked) queueGrantMail(t.dataset.g, t.dataset.em, t.dataset.nm, t.dataset.k); } catch { t.checked = !t.checked; toast('Modification impossible'); }
    t.disabled = false; };
  $('#rqlist').onclick = async e => { const ok = e.target.closest('[data-rqok]'), no = e.target.closest('[data-rqno]'); const id = (ok || no)?.dataset[ok ? 'rqok' : 'rqno']; if (!id) return; const r = reqs.find(x => x.uid === id);
    try { if (ok) { await CL.db.doc(`grants/${id}`).set({...Object.fromEntries((r.secs || []).map(s => [s, true])), at: Date.now()}, {merge: true}); notify('grant', {to: r.email, name: r.name, secs: (r.secs || []).map(s => SEC_N[s])}); } await CL.db.doc(`requests/${id}`).delete(); toast(ok ? 'Accès accordé' : 'Demande refusée'); RENDER.admin(); } catch { toast('Action impossible'); } };
};
function queueGrantMail(uidX, em, nm, k) { (grantQ[uidX] ||= {em, nm, s: new Set()}).s.add(k); clearTimeout(grantT); grantT = setTimeout(() => { for (const [id, q] of Object.entries(grantQ)) { notify('grant', {to: q.em, name: q.nm, secs: [...q.s].map(s => SEC_N[s])}); delete grantQ[id]; } }, 4000); }
async function importPriv(txt) {
  let o; try { o = JSON.parse(txt); } catch { return toast('JSON invalide'); }
  if (o.kind !== 'contenu-prive') return toast('Ce fichier n’est pas contenu-prive.json');
  S.priv = {v: o.v || 1, shops: o.shops || [], src: o.src || {}, zones: o.zones || {}, perso: o.perso || null, daysP: o.daysP || {}, daysX: o.daysX || {}, resto: o.resto || [], grill: o.grill || [], todoP: o.todoP || [], todoX: o.todoX || [], hostel: o.hostel || null};
  if (S.priv.hostel?.zh && !S.settings.hostelZh) { S.settings.hostelZh = S.priv.hostel.zh; S.settings.hostelEn = S.priv.hostel.en || ''; save('settings'); }
  const n = tagPriv(); save('priv'); save('days'); applyPriv(); route();
  toast(`Contenu privé chargé : ${S.priv.shops.length} adresses, ${n} étapes reliées`);
}

/* ---------- Démarrage ---------- */
function afterLoad() {
  if (!S.done || typeof S.done !== 'object') S.done = {};
  if (!Array.isArray(S.wish)) S.wish = [];
  if (!Array.isArray(S.days) || !S.days.length) S.days = seedDays();
  document.documentElement.classList.toggle('eco', !!S.settings.eco);
  S.products.forEach(p => { if (OLD_CATS[p.cat]) p.cat = OLD_CATS[p.cat]; });
  if (MODE === 'own' && CL.admin) tagPriv();
  dayIx = Math.max(0, S.days.findIndex(d => d.d === szDate()));
}
(async () => {
  netUI(); route();
  const acl = LS.get('szcc-acl', null);
  if (acl) { CL.admin = !!acl.admin; CL.adminUid = acl.adminUid || ''; CL.grants = acl.grants || {}; CL.hook = acl.hook || ''; }
  await DB.open();
  let hasOwn = false; try { hasOwn = !!(await DB.get('kv', 'carnet')) || ((await DB.get('kv', 'products')) || []).length > 0 || ((await DB.get('kv', 'suppliers')) || []).length > 0; } catch {}
  const want = LS.get('szcc-mode', null);
  MODE = CL.admin ? 'own' : want === 'own' ? 'own' : want === 'ref' ? 'ref' : hasOwn ? 'own' : 'ref';
  computeACL();
  try { STAMPS = (await DB.get('kv', 'stamps')) || {}; } catch {}
  if (MODE === 'own') {
    for (const k of KEYS) { try { const v = await DB.get('kv', k); if (v !== undefined && v !== null) { S[k] = k === 'budget' ? {...S.budget, ...v} : v; if (SYNC.includes(k) && !STAMPS[k]) STAMPS[k] = 1; } } catch {} }
    try { const dv = await DB.get('kv', 'daysV'); if (!S.carnet || S.carnet.ref) { if (dv && dv < 5) { S.days = seedDays(); tagPriv(); save('days'); } else if ((dv || 1) < DAYS_V) { mergeDays(dv || 1); await saveNow('days'); } } await DB.put('kv', 'daysV', DAYS_V); } catch {}
  } else {
    for (const k of LOCAL_KEYS) { try { const v = await DB.get('kv', k); if (v !== undefined && v !== null) S[k] = v; } catch {} }
    try { MINE = (await DB.get('kv', 'carnet')) || null; } catch {}
    const r = LS.get('szcc-rate', null); if (r) Object.assign(S.budget, {rate: r.rate, rateAt: r.at, rateSrc: r.src});
  }
  try { const c = await DB.get('kv', 'refc'); if (c) REFC = {pub: c.pub || null, docs: c.docs || {}}; } catch {}
  if (MODE === 'ref') applyRef(); else applyPriv();
  afterLoad(); route();
  try { if ('serviceWorker' in navigator && /^(https:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.href)) await navigator.serviceWorker.register('sw.js'); } catch {}
  try { navigator.storage?.persist?.(); } catch {}
  sync();
  cloudInit();
})();
}
