// PR Department: your photo and your real workout, on sixty different posters.

import { LAYOUTS } from './poster-catalog.js';
import { demoSubject, makeSubject } from './posters/subject.js';
import { SHAPES, SITES } from './posters/sites.js';
import { cleanTitle } from './posters/words.js';
import { openPress } from './press.js';
import { attachSwipeDrag } from './swipe-deck.js';

const $ = (id) => document.getElementById(id);
const all = (sel) => [...document.querySelectorAll(sel)];
const pref = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`hevy-receipt-${key}`)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`hevy-receipt-${key}`, JSON.stringify(value)); } catch { /* private mode */ } },
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const state = {
  session: null,
  workout: 0,
  poster: LAYOUTS[0].id,
  inks: Object.fromEntries(LAYOUTS.map((l) => [l.id, 0])), // each poster remembers its own colors
  site: SITES.some((s) => s.id === pref.get('site', '')) ? pref.get('site', '') : SITES[0].id, // where the poster is going
  units: pref.get('units', 'kg'),
  show: { name: true, link: false, amounts: true, ...pref.get('show', {}) }, // what the lifter wants on the poster
  name: pref.get('name', ''), // a name typed in by hand; empty means their Hevy username
  link: pref.get('link', ''), // their own link; empty means their Hevy profile
  loves: pref.get('favorites', []),
  subject: null,
  cut: true,
  photo: 0, // goes up with every new photo, so old prints are never shown
  rev: 0, // goes up on workout refresh/sign-out, so edited workouts never serve stale prints
  own: false,
  file: null, // the lifter's photo as it came in, kept so signing in doesn't lose it
  busy: null, // the photo being cut out right now
};

// ── Printing ─────────────────────────────────────────────────────────────────
let press = null, printing = false, loading = false;
const prints = new Map(); // key → { url, blob }
const failed = new Set();
const thumbs = new Map(); // poster id → { url, key }
const onScreen = new Set(); // posters showing in the open list

let order = LAYOUTS; // hearted posters first; the swipe follows it too
const layout = (by = 0) => order[(order.findIndex((l) => l.id === state.poster) + by + order.length) % order.length];
const lovedInks = (l) => state.loves.filter((x) => x.startsWith(`${l.id}--`)).map((x) => x.split('--')[1]);
function heartsFirst() {
  const loved = [...new Set(state.loves.map((x) => x.split('--')[0]))].map((id) => LAYOUTS.find((l) => l.id === id)).filter(Boolean);
  order = [...loved, ...LAYOUTS.filter((l) => !loved.includes(l))];
}
const ink = (l = layout()) => l.inks[state.inks[l.id]];
const workout = () => state.session?.workouts?.[state.workout] || null;
const site = () => SITES.find((s) => s.id === state.site);
const username = () => workout()?.handle || state.session?.user?.username || '';
const profile = () => `hevy.com/user/${username()}`;
const showing = () => ({ name: state.show.name, as: state.show.name ? state.name : '', link: state.show.link ? state.link || profile() : '', amounts: state.show.amounts });
const keyOf = (l, k = ink(l)) => [l.id, k.id, workout()?.id, state.rev, state.units, site().shape, state.photo, state.cut, ...Object.values(showing())].join('|');

let dealt = null; // the next shuffle, picked early so it can be printed before anyone taps
function deal() {
  const l = pick(LAYOUTS.filter((x) => x.id !== state.poster));
  dealt = { l, k: pick(l.inks) };
}

/** Print what's on screen first, then the open list, then the next shuffle and the ones a swipe away. */
async function pump() {
  if (printing || loading || !press || !state.subject || state.busy || !workout()) return;
  if (!dealt || dealt.l.id === state.poster) deal();
  const job = (l) => ({ l, k: ink(l) }), missing = ({ l, k }) => !failed.has(keyOf(l, k)) && !prints.has(keyOf(l, k));
  const listed = order.find((l) => onScreen.has(l.id) && !failed.has(keyOf(l)) && thumbs.get(l.id)?.key !== keyOf(l));
  const now = job(layout()), next = missing(now) ? now : listed ? job(listed) : [job(layout(1)), dealt, job(layout(-1)), job(layout(2)), job(layout(-2))].find(missing);
  if (!next) return;
  printing = true;
  const { l, k } = next, key = keyOf(l, k);
  try {
    const { blob, thumb } = await press.print({ layoutId: l.id, inkId: k.id, workout: workout(), options: { units: state.units, shape: site().shape, show: showing() } });
    prints.set(key, { url: URL.createObjectURL(blob), blob });
    if (key === keyOf(l)) setThumb(l.id, URL.createObjectURL(thumb), key);
    while (prints.size > 30) { const [old, p] = prints.entries().next().value; URL.revokeObjectURL(p.url); prints.delete(old); }
  } catch (err) {
    failed.add(key);
    console.error('Poster did not print:', l.id, err);
  }
  printing = false;
  if (key === keyOf(layout())) showPoster(); else showPeeks();
  setTimeout(pump, 30);
}
function setThumb(id, url, key) {
  if (thumbs.has(id)) URL.revokeObjectURL(thumbs.get(id).url);
  thumbs.set(id, { url, key });
  const img = $('poster-grid').querySelector(`[data-poster="${id}"] img`);
  if (img) img.src = url;
}
async function useSubject() {
  const s = state.subject;
  loading = true;
  try { await press.subject(state.cut ? s : { ...s, cut: null, outline: s.cut }); } finally { loading = false; }
}
/** The finished file for what's on screen, waiting for it if it's still printing. */
async function currentPrint() {
  for (let i = 0; i < 200; i++) {
    const key = keyOf(layout());
    if (prints.has(key)) return prints.get(key);
    if (failed.has(key)) break;
    pump();
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('That poster did not print.');
}
const fileName = () => `pr-department-${layout().id}-${state.site}.jpg`;

// ── The screen ───────────────────────────────────────────────────────────────
let detach = null;
function showPoster({ enter = false } = {}) {
  const stage = $('card-stage'), l = layout(), done = prints.get(keyOf(l));
  detach?.();
  const card = document.createElement('article');
  card.className = `hr-card${enter ? ' hr-card--enter' : ''}`;
  const img = document.createElement('img');
  img.className = 'hr-card-img';
  img.alt = `${l.name}, ${ink(l).name}`;
  img.draggable = false;
  const empty = Boolean(state.session) && !workout();
  if (state.busy) { img.src = state.busy; card.classList.add('is-cutting'); }
  else if (done) img.src = done.url;
  else { img.src = thumbs.get(l.id)?.url || `/thumbs/${l.id}.jpg`; card.classList.add(empty ? 'is-empty' : 'is-printing'); }
  card.append(img);
  if (state.busy || empty) {
    const p = document.createElement('p');
    p.className = 'hr-card-note';
    p.setAttribute('role', 'status');
    p.textContent = state.busy ? 'Cutting you out' : 'No workouts in Hevy yet. Log one and refresh.';
    card.append(p);
  }
  stage.replaceChildren(card);
  showPeeks();
  detach = state.busy ? null : attachSwipeDrag(card, { onSwipe: (dir) => setTimeout(() => step(dir === 'next' ? 1 : -1), 130) });
}
/** On a wide screen the posters on either side show too. */
function showPeeks() {
  for (const [id, by] of [['btn-prev', -1], ['btn-next', 1]]) {
    const l = layout(by), src = prints.get(keyOf(l))?.url || thumbs.get(l.id)?.url || `/thumbs/${l.id}.jpg`, img = $(id).firstElementChild;
    img.onload = () => $(id).style.setProperty('--own', img.naturalWidth / img.naturalHeight);
    if (img.getAttribute('src') !== src) img.src = src;
  }
}
const halves = (k) => `linear-gradient(135deg, ${k.swatch[0]} 50%, ${k.swatch[1]} 50%)`;
function showControls() {
  const l = layout(), k = ink(l), size = SHAPES[site().shape];
  $('studio').style.setProperty('--shape', size.w / size.h);
  $('site-label').textContent = site().short || site().name;
  $('site-select').value = state.site;
  $('workout-label').textContent = $('workout-select').selectedOptions[0]?.textContent || '';
  $('poster-name').textContent = l.name;
  all('.hr-thumb').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.poster === l.id)));
  $('color-name').textContent = k.name;
  $('posters-btn').setAttribute('aria-label', `Poster: ${l.name}`);
  $('colors-btn').setAttribute('aria-label', `Colors: ${k.name}`);
  $('color-dot').style.background = halves(k);
  $('fav-btn').lastElementChild.textContent = state.loves.includes(`${l.id}--${k.id}`) ? 'Hearted' : 'Heart';
  $('fav-btn').setAttribute('aria-pressed', String(state.loves.includes(`${l.id}--${k.id}`)));
  if ($('colors-dialog').open) showColors();
  const press1 = (attr, value) => all(`[data-${attr}]`).filter((b) => b.classList.contains('hr-seg')).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(`data-${attr}`) === value)));
  press1('units', state.units); press1('cut', state.cut ? 'on' : 'off');
  press1('theme-set', document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  all('[data-show]').forEach((b) => b.setAttribute('aria-checked', String(state.show[b.dataset.show])));
  $('name-input').hidden = !state.show.name;
  $('link-input').hidden = !state.show.link;
  $('bar').dataset.lead = state.own ? 'share' : 'photo'; // the blue one is always the next thing to do
}
const heart = () => { const s = document.createElement('span'); s.className = 'hr-heart'; s.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.8 5.6a5.4 5.4 0 0 0-7.7 0L12 6.7l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7L12 22l8.8-8.7a5.4 5.4 0 0 0 0-7.7z"/></svg>'; return s; };
let watcher = null;
/** The two lists: a sheet over the bottom on a phone, a panel beside the poster that stays open on a wide screen. */
const wide = matchMedia('(min-width: 900px)');
function toggleSheet(id) {
  const d = $(id), was = d.open;
  for (const x of ['posters-dialog', 'colors-dialog']) if ($(x).open) $(x).close();
  if (was) return;
  if (wide.matches) d.show(); else d.showModal();
}
function openPosters() {
  if ($('posters-dialog').open) { $('posters-dialog').close(); return; }
  heartsFirst();
  onScreen.clear();
  watcher?.disconnect();
  watcher = new IntersectionObserver((seen) => { for (const e of seen) onScreen[e.isIntersecting ? 'add' : 'delete'](e.target.dataset.poster); pump(); }, { root: $('poster-grid') });
  $('poster-grid').replaceChildren(...order.map((l) => {
    const b = document.createElement('button'), img = document.createElement('img');
    b.type = 'button'; b.className = 'hr-thumb'; b.dataset.poster = l.id; b.title = l.name;
    b.setAttribute('aria-label', l.name); b.setAttribute('aria-pressed', String(l.id === state.poster));
    img.loading = 'lazy'; img.src = thumbs.get(l.id)?.url || `/thumbs/${l.id}.jpg`; img.alt = ''; img.width = 80; img.height = 100; img.draggable = false;
    b.append(img);
    if (lovedInks(l).length) b.append(heart());
    watcher.observe(b);
    return b;
  }));
  toggleSheet('posters-dialog');
  $('poster-grid').scrollTop = 0;
}
function showColors() {
  const l = layout(), loved = lovedInks(l), inks = [...l.inks].sort((a, b) => loved.includes(b.id) - loved.includes(a.id));
  $('color-grid').replaceChildren(...inks.map((k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hr-swatch'; b.dataset.ink = k.id; b.title = k.name;
    b.setAttribute('aria-label', k.name); b.setAttribute('aria-pressed', String(k === ink(l)));
    b.style.background = halves(k);
    if (loved.includes(k.id)) b.append(heart());
    return b;
  }));
}
function refresh(opts) { showControls(); showPoster(opts); pump(); }
function step(by) { state.poster = layout(by).id; refresh({ enter: true }); }
function showAccount() {
  const s = state.session, live = s.connected, name = `@${s.user?.username || 'hevy'}`;
  $('header-live-dot').hidden = !live;
  $('header-account-label').textContent = live ? name : 'Sign in';
  $('header-account-btn').dataset.initial = live ? name[1].toUpperCase() : '';
  $('account-connected-block').hidden = !live;
  $('account-connect-block').hidden = live;
  $('account-handle').textContent = name;
  $('account-count').textContent = `${s.workouts.length} ${s.workouts.length === 1 ? 'workout' : 'workouts'}`;
  $('workout-select').replaceChildren(...s.workouts.map((w, i) => {
    const day = w.startTime ? new Date(w.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
    return new Option([day, cleanTitle(w.title)].filter(Boolean).join(', '), i, false, i === state.workout);
  }));
}
let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.classList.add('is-on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
}
function setTheme(theme) {
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0e1116' : '#f5f7fa';
  pref.set('theme', theme);
}

// ── Actions ──────────────────────────────────────────────────────────────────
async function api(method, url, body) {
  const res = await fetch(url, {
    method, credentials: 'same-origin',
    headers: { 'X-HevyReceipt-Req': '1', Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.session) { state.session = data.session; state.workout = 0; state.rev += 1; failed.clear(); showAccount(); refresh(); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
/** Signing in leaves this page, so the photo and the poster wait on the phone (never on a server) and come back after. */
function shelf(mode, run) {
  return new Promise((done, fail) => {
    const open = indexedDB.open('pr-department', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('shelf');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('shelf', mode), req = run(tx.objectStore('shelf'));
      tx.oncomplete = () => { db.close(); done(req.result); };
      tx.onabort = () => { db.close(); fail(tx.error); };
    };
  });
}
async function signIn() {
  const mine = { poster: state.poster, ink: state.inks[state.poster], file: state.own ? state.file : null };
  try { await shelf('readwrite', (s) => s.put(mine, 'mine')); } catch { /* private mode */ }
  window.location.href = '/auth/hevy/start';
}
async function comeBack() {
  try {
    const mine = await shelf('readonly', (s) => s.get('mine'));
    if (mine) await shelf('readwrite', (s) => s.delete('mine'));
    return mine || null;
  } catch { return null; }
}
async function takePhoto(file) {
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url;
  try { await img.decode(); } catch { URL.revokeObjectURL(url); toast("That photo wouldn't open. Try another one."); return; }
  state.busy = url;
  showPoster();
  try {
    const s = await makeSubject(img);
    state.subject = s; state.own = true; state.file = file; state.cut = Boolean(s.cut); state.photo += 1;
    await useSubject();
    if (!s.cut) toast("Couldn't spot you, so your whole photo is on there.");
  } catch (err) {
    console.error(err);
    toast("That photo didn't work. Try another one.");
  }
  state.busy = null;
  URL.revokeObjectURL(url);
  refresh({ enter: true });
}
function save(p) {
  const a = document.createElement('a');
  a.href = p.url; a.download = fileName(); a.click();
}
let sending = null;
async function share() {
  if (state.session && !workout()) { toast('No workouts in Hevy yet. Log one and refresh.'); return; }
  const p = await currentPrint();
  sending = { files: [new File([p.blob], fileName(), { type: 'image/jpeg' })] };
  const phone = matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.(sending));
  $('share-app-btn').hidden = !phone;
  $('share-download-btn').classList.toggle('hr-btn--primary', !phone);
  $('share-img').src = p.url;
  $('share-status').hidden = true;
  $('share-post-hevy').disabled = false;
  $('share-post-hevy').textContent = 'Post to Hevy';
  $('share-dialog').showModal();
}
function say(el, msg, kind = '') { el.hidden = false; el.className = `hr-status ${kind}`; el.textContent = msg; }
async function postToHevy() {
  const btn = $('share-post-hevy'), status = $('share-status'), w = workout();
  if (btn.textContent === 'Done') { $('share-dialog').close(); return; }
  if (!state.session?.connected) {
    if (state.session?.oauthConfigured) signIn();
    else say(status, "Hevy sign-in isn't switched on yet. Copy or save it for now.");
    return;
  }
  if (!w) { say(status, 'No workouts in Hevy yet. Log one and refresh.', 'is-err'); return; }
  btn.disabled = true; btn.textContent = 'Posting';
  try {
    const { blob } = await currentPrint();
    const imageDataUrl = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
    await api('POST', `/api/workouts/${encodeURIComponent(w.id)}/post-image`, { imageDataUrl });
    say(status, `It's on ${cleanTitle(w.title)} in Hevy.`, 'is-ok');
    btn.textContent = 'Done';
  } catch (err) {
    say(status, err.message || "Hevy didn't take it. Try again.", 'is-err');
    btn.textContent = state.session.connected ? 'Try again' : 'Sign in';
  }
  btn.disabled = false;
}

function wire() {
  $('posters-btn').addEventListener('click', openPosters);
  $('posters-dialog').addEventListener('close', () => { onScreen.clear(); watcher?.disconnect(); });
  $('poster-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-poster]');
    if (!b) return;
    state.poster = b.dataset.poster;
    if (!wide.matches) $('posters-dialog').close();
    refresh({ enter: true });
  });
  $('colors-btn').addEventListener('click', () => { showColors(); toggleSheet('colors-dialog'); });
  $('color-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ink]');
    if (b) { state.inks[state.poster] = layout().inks.findIndex((k) => k.id === b.dataset.ink); refresh(); }
  });
  $('site-select').append(...SITES.map((s) => new Option(s.name, s.id)));
  $('site-select').addEventListener('change', (e) => { state.site = e.target.value; pref.set('site', state.site); refresh(); });
  $('workout-select').addEventListener('change', (e) => { state.workout = Number(e.target.value) || 0; refresh(); });
  $('photo-input').addEventListener('change', (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) takePhoto(f); });
  $('btn-prev').addEventListener('click', () => step(-1));
  $('btn-next').addEventListener('click', () => step(1));
  $('fav-btn').addEventListener('click', () => {
    const id = `${layout().id}--${ink().id}`;
    state.loves = state.loves.includes(id) ? state.loves.filter((x) => x !== id) : [id, ...state.loves];
    pref.set('favorites', state.loves);
    showControls();
  });
  $('remix-btn').addEventListener('click', () => {
    if (!dealt || dealt.l.id === state.poster) deal();
    const { l, k } = dealt;
    dealt = null;
    state.poster = l.id;
    state.inks[l.id] = l.inks.indexOf(k);
    refresh({ enter: true });
  });
  $('btn-share').addEventListener('click', () => share().catch((e) => toast(e.message)));

  document.addEventListener('click', async (e) => {
    const seg = e.target.closest('.hr-seg');
    if (!seg) return;
    if (seg.dataset.units) { state.units = seg.dataset.units; pref.set('units', state.units); }
    else if (seg.dataset.themeSet) setTheme(seg.dataset.themeSet);
    else if (seg.dataset.cut) {
      const on = seg.dataset.cut === 'on';
      if (on && !state.subject?.cut) { toast("Couldn't spot you in this one."); return; }
      state.cut = on;
      showPoster(); // show it's working before the press has the new picture
      await useSubject();
    }
    refresh();
  });
  all('[data-show]').forEach((b) => b.addEventListener('click', () => {
    state.show[b.dataset.show] = !state.show[b.dataset.show];
    pref.set('show', state.show);
    refresh();
  }));
  $('tune-btn').addEventListener('click', () => { $('name-input').value = state.name || username(); $('link-input').value = state.link || profile(); $('tune-dialog').showModal(); });
  for (const id of ['name-input', 'link-input']) {
    $(id).addEventListener('focus', (e) => e.target.select());
    $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  }
  $('name-input').addEventListener('change', (e) => {
    const typed = e.target.value.replace(/\s+/g, ' ').trim();
    state.name = typed.replace(/^@/, '') === username() ? '' : typed;
    e.target.value = state.name || username();
    pref.set('name', state.name);
    refresh();
  });
  $('link-input').addEventListener('change', (e) => {
    const typed = e.target.value.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');
    state.link = typed === profile() ? '' : typed;
    e.target.value = state.link || profile();
    pref.set('link', state.link);
    if (typed && !state.show.link) { state.show.link = true; pref.set('show', state.show); }
    refresh();
  });
  $('header-account-btn').addEventListener('click', () => { $('modal-oauth-note').hidden = true; $('account-dialog').showModal(); });
  all('dialog').forEach((d) => d.addEventListener('click', (e) => {
    const r = d.getBoundingClientRect(), outside = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('[data-close]')) d.close();
  }));

  $('share-app-btn').addEventListener('click', async () => {
    try { await navigator.share(sending); $('share-dialog').close(); } catch (err) { if (err?.name !== 'AbortError') toast("That didn't open. Save it and post it from your photos."); }
  });
  $('share-post-hevy').addEventListener('click', postToHevy);
  $('share-download-btn').addEventListener('click', () => currentPrint().then(save));
  $('share-copy-btn').addEventListener('click', async () => {
    const png = currentPrint().then(async ({ blob }) => {
      const bmp = await createImageBitmap(blob), c = document.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
      return new Promise((done) => c.toBlob(done, 'image/png'));
    });
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      $('share-copy-btn').textContent = 'Copied';
      setTimeout(() => { $('share-copy-btn').textContent = 'Copy'; }, 2000);
    } catch { save(await currentPrint()); }
  });
  $('modal-oauth-btn').addEventListener('click', () => {
    if (state.session?.oauthConfigured) signIn();
    else say($('modal-oauth-note'), "Hevy sign-in isn't switched on yet.");
  });
  $('refresh-workouts-btn').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { state.session = await api('POST', '/api/workouts/refresh'); state.workout = 0; state.rev += 1; failed.clear(); $('account-dialog').close(); showAccount(); refresh(); }
    catch (err) { toast(err.message || "Hevy didn't answer. Try again."); }
    e.target.disabled = false;
  });
  $('disconnect-btn').addEventListener('click', async () => {
    state.session = await api('POST', '/api/disconnect');
    state.workout = 0; state.rev += 1; failed.clear(); $('account-dialog').close(); showAccount(); refresh();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { for (const x of ['posters-dialog', 'colors-dialog']) if ($(x).open) $(x).close(); }
    if (document.querySelector('dialog:modal') || e.target.closest('input, select')) return;
    if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  });
}

async function boot() {
  setTheme(pref.get('theme', 'light'));
  wire();
  // hearts come back in the colors they were hearted in, newest first
  for (const love of [...state.loves].reverse()) { const [id, k] = love.split('--'), at = LAYOUTS.find((l) => l.id === id)?.inks.findIndex((x) => x.id === k); if (at >= 0) state.inks[id] = at; }
  heartsFirst();
  state.poster = order[0].id; // the newest heart, or else the shirt
  const params = new URLSearchParams(location.search), authError = params.get('authError');
  const back = params.has('connected') || Boolean(authError), left = await comeBack(), mine = back ? left : null;
  if (back) history.replaceState({}, '', '/');
  if (LAYOUTS.some((l) => l.id === mine?.poster)) { state.poster = mine.poster; state.inks[mine.poster] = mine.ink; }
  showControls();
  showPoster();
  const [session, subject, p] = await Promise.all([api('GET', '/api/session'), demoSubject(), openPress()]);
  state.session = session; press = p;
  state.subject ??= subject;
  showAccount();
  if (mine?.file) await takePhoto(mine.file);
  else { await useSubject(); refresh(); }
  if (authError) toast("Hevy didn't sign you in. Try again.");
}
boot().catch((err) => { console.error(err); toast("This didn't load. Refresh to try again."); });
