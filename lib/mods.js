/*
 * mods.js: the frame for Tester's modules. Each module is one file in mods/, with its own number and its own on/off switch.
 *
 *  - To turn a module off: Tester start page > 9. Modules. It stops on every open page at once; nothing else changes.
 *  - To remove a module for good: delete its line in MODS below and its file in mods/, then run tools/build.js.
 *  - A module that fails is stopped by itself. The scanner and the dashboard go on without it.
 *  - Modules never change a scan, a deployment or the hours. What they save goes to Firestore field/<id>, apart from the duty records.
 *
 * A module's file has:  export function start(m) { ... }   with m = the tools made by tools() below.
 * What m makes (screens, listeners, changes to the page) is taken away again when the module stops.
 */
export const MODS = [
  { no: '01', file: '01-sync-newest.js', on: ['scanner'], name: 'Sync now gets the newest', what: 'Pressing Sync now or Refresh on a phone gets what the other phones scanned at once, instead of waiting up to about 90 seconds.', from: 'Found in the pretend shift, 25 Dec 2026' },
  { no: '02', file: '02-one-sign-in.js', on: ['scanner', 'dashboard'], name: 'One sign-in', what: 'Signed in on one Tester page means signed in on all of them, on the same device. Sign out and Erase still sign out everywhere.', from: 'Fritz’s sign-in this morning' },
  { no: '03', file: '03-roll-call.js', on: ['dashboard'], name: 'Roll call by radio', what: 'A headcount. Base calls each station by radio, and the laptop operator marks All here or ticks who is missing. No phone is needed at the station.', from: 'Personnel accountability checks in fire and rescue apps' },
  { no: '04', file: '04-announcements.js', on: ['scanner', 'dashboard'], name: 'Announcements', what: 'Base sends a short message to every phone. It stays on top until the officer taps Got it, and Base sees how many phones have seen it.', from: 'Broadcast messages in volunteer and event apps' },
  { no: '05', file: '05-requests.js', on: ['dashboard'], name: 'Requests by radio', what: 'A station calls Base for more people, a nurse or doctor, supplies or water. The laptop operator types it in, then marks it On the way and Done. Anything not on the list can be typed.', from: 'Resource request boards in incident apps' },
  { no: '06', file: '06-time-at-post.js', on: ['dashboard'], name: 'Time at post', what: 'Who has been at the same post the longest, and who at Base has rested the most, so you know who to swap. The limit can be changed.', from: 'Work and rest guides for responders' },
  { no: '07', file: '07-situation-report.js', on: ['dashboard'], name: 'Situation report', what: 'One press makes a short report of right now, to copy into Messenger or print. Numbers only, no names.', from: 'Situation reports in incident apps' },
  { no: '08', file: '08-activity-log.js', on: ['dashboard'], name: 'Activity log', what: 'Everything that happened today, in order: scans, deployments, roll calls, announcements and requests. Search it or save it as a spreadsheet file.', from: 'Activity logs (form ICS 214)' },
  { no: '09', file: '09-heat-and-rain.js', on: ['scanner', 'dashboard'], name: 'Heat and rain', what: 'The heat index at the Basilica in PAGASA’s levels, and the chance of rain in the next hours. An estimate from Open-Meteo; follow PAGASA.', from: 'Weather feeds in incident apps' },
  { no: '10', file: '10-who-is-where.js', on: ['scanner'], name: 'Who is where', what: 'Every station and who is there now, on the phone. Useful for officers walking around.', from: 'Status boards in incident apps' },
  { no: '11', file: '11-screen.js', on: ['scanner'], name: 'Night and large text', what: 'A dark screen for the night, larger text, and keeping the screen on. Set on each phone, in Sync.', from: 'Field use at night and in strong sun' },
  { no: '12', file: '12-practice-day.js', on: ['start'], name: 'Practice day', what: 'Fills today with a made-up shift, so you can look around without scanning. One press removes it again and leaves your own scans.', from: 'So Fritz can try the modules without cards' }
];
const local = { get(k, d) { try { const v = localStorage.getItem('tester.mod.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('tester.mod.' + k, JSON.stringify(v)); } catch (e) { /* no storage */ } } };
export const isOn = (sw, no) => (sw || {})[no] !== false;              // on, unless it was turned off
const deep = (a, b) => { const o = Object.assign({}, a); Object.keys(b).forEach((k) => { o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a && typeof a[k] === 'object' && a[k] ? deep(a[k], b[k]) : b[k]; }); return o; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = (t) => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' }).format(new Date(t));

// ---------- What the modules share between devices: Firestore field/<id>, today only ----------
// Everything is kept on the device first and sent when there is signal, so a request made with no signal is not lost.
// Who gets a record (it costs one read on each device that gets it): laptops get all of them; a phone gets those for all phones, and its own.
// Without this, every phone read every other phone's "Got it", which grew with phones x phones (stress test, 25 Dec 2026).
export function makeField(B, F, page, code) {
  const col = F.collection(B.db, 'field'), key = 'out.' + page, watchers = new Set();
  const fly = new Map();                              // saves on their way: a retry waits for the same one, never sends a second
  let out = local.get(key, {}), server = new Map(), day = '', off = null, sending = false, timer = 0, wait = 3000;
  const tell = () => watchers.forEach((fn) => { try { fn(); } catch (e) { B.stats.error('Module: ' + e.message); } });
  const today = () => B.ymd(Date.now());
  function listen() {
    if (off) off(); day = today(); server = new Map();
    let first = true;
    off = F.onSnapshot(F.query(col, page === 'scanner' ? F.where('to', 'array-contains-any', [day + ' all', day + ' ' + code()]) : F.where('day', '==', day)), (s) => {
      let n = 0; s.docChanges().forEach((c) => { n++; if (c.type === 'removed') server.delete(c.doc.id); else server.set(c.doc.id, c.doc.data()); });
      B.counted(Math.max(first ? 1 : 0, n), 0); first = false; wait = 3000; tell();
    }, () => { off = null; setTimeout(listen, wait); wait = Math.min(wait * 2, 60000); });
  }
  async function flush() {
    clearTimeout(timer); const ids = Object.keys(out);
    if (sending || !ids.length || navigator.onLine === false || !B.auth.currentUser) return;
    sending = true; let failed = false;
    try {
      for (const id of ids) {
        const x = out[id], sent = JSON.stringify(x);
        let f = fly.get(id);
        if (!f || f.sent !== sent) { f = { sent }; fly.set(id, f); f.p = F.setDoc(F.doc(col, id), Object.assign(JSON.parse(sent), { srv: F.serverTimestamp() }), { merge: true }).then(() => { B.counted(0, 1); if (JSON.stringify(out[id]) === sent) { delete out[id]; local.set(key, out); tell(); } }).finally(() => { if (fly.get(id) === f) fly.delete(id); }); f.p.catch(() => {}); }
        await Promise.race([f.p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20000))]);
      }
    } catch (e) { failed = true; }
    sending = false; tell(); if (Object.keys(out).length) timer = setTimeout(flush, failed ? 8000 : 50);
  }
  listen(); addEventListener('online', flush); const t = setInterval(() => { if (day !== today()) listen(); flush(); }, 30000); flush();
  return {
    /** Today's records of one kind, newest first. waiting = not sent yet. */
    list(kind) {
      const o = []; new Set([...server.keys(), ...Object.keys(out)]).forEach((id) => { const x = deep(server.get(id) || {}, out[id] || {}); if (x.kind === kind && x.day === today()) o.push(Object.assign(x, { id, waiting: !!out[id] })); });
      return o.sort((a, b) => (a.at < b.at ? 1 : -1));
    },
    /** Adds a record, or changes parts of one. to: 'all' phones (usual), 'base' = laptops only, or one phone's code. */
    save(id, x, to = 'all') { out[id] = deep(out[id] || {}, Object.assign({ day: today(), to: [today() + ' ' + to] }, x)); local.set(key, out); tell(); flush(); return id; },
    newId: (kind) => kind + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
    watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
    busy: () => sending || Object.keys(out).length > 0,
    stop() { if (off) off(); clearInterval(t); clearTimeout(timer); removeEventListener('online', flush); }
  };
}

// ---------- One place on the screen for all modules: a Field tab on phones, a Field panel on the dashboard ----------
const CSS = `
.md-card{background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:12px 14px;margin:0 0 12px}.md-card h3{margin:0 0 6px;font-size:16px;text-transform:none;letter-spacing:0;color:#1b2a5c}
.md-card p{margin:4px 0 8px}.md-mut{color:#526075;font-size:14px}.md-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}.md-row>*{flex:0 1 auto}
.md-item{border-top:1px solid #e2e8f0;padding:9px 0}.md-item:first-of-type{border-top:0}.md-tag{display:inline-block;border-radius:20px;padding:2px 9px;font-size:12.5px;font-weight:700;background:#e2e8f0;color:#1f2937}
.md-tag.a{background:#fdecc8;color:#7c4a03}.md-tag.g{background:#dcf5e3;color:#14532d}.md-tag.r{background:#fde2e2;color:#7f1d1d}
.md-card input[type=text],.md-card textarea,.md-card select{font:inherit;width:100%;box-sizing:border-box;padding:10px;border:1px solid #94a3b8;border-radius:8px;background:#fff;color:#1f2937}.md-card textarea{min-height:64px}
.md-chk{display:flex;gap:10px;align-items:center;padding:7px 0;font-weight:400;margin:0}.md-chk input{width:22px;height:22px;flex:none;margin:0}
.md-ban{display:flex;gap:10px;align-items:center;background:#1b2a5c;color:#fff;padding:12px 14px;border-bottom:1px solid #fff}.md-ban span{flex:1;overflow-wrap:anywhere}.md-ban button{background:#fff;color:#1b2a5c;border:0;border-radius:8px;padding:9px 14px;font-weight:700;flex:none}
.md-n{display:inline-block;min-width:20px;border-radius:20px;background:#b91c1c;color:#fff;font-size:12px;font-weight:700;text-align:center;padding:1px 5px;margin-left:5px;box-sizing:border-box}
#md-panel{position:absolute;top:0;right:0;bottom:0;width:430px;max-width:100%;z-index:8;background:#f8fafc;border-left:1px solid #cbd5e1;box-shadow:-6px 0 20px rgba(0,0,0,.14);display:flex;flex-direction:column}
#md-panel .md-top{display:flex;gap:8px;align-items:center;padding:10px 14px 6px}#md-panel .md-top b{flex:1;font-size:18px;color:#1b2a5c}#md-tabs{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px;border-bottom:1px solid #cbd5e1}#md-tabs button.on{background:#1b2a5c;color:#fff}
#md-body{flex:1;overflow:auto;padding:12px 14px 24px}`;
function makeShell(page) {
  const parts = new Map(), phone = page === 'scanner'; let nav = null, sec = null, open = '', style = null, drawn = 0;
  const $ = (id) => document.getElementById(id), el = (tag, id, cls, html) => { const n = document.createElement(tag); if (id) n.id = id; if (cls) n.className = cls; if (html) n.innerHTML = html; return n; };
  const total = () => [...parts.values()].reduce((n, p) => { try { return n + (p.badge && !p.quiet ? p.badge() || 0 : 0); } catch (e) { return n; } }, 0);
  const badge = (n) => n ? `<span class="md-n">${n}</span>` : '';
  const typing = (box) => box && box.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox';
  const paint = (p, box, force) => { if (!force && (typing(box) || box.querySelector('[data-hold]'))) return; try { p.draw(box); } catch (e) { box.innerHTML = '<p class="md-mut">This module had a problem.</p>'; p.bad(e); } };
  function build() {
    if (!style) { style = el('style'); style.textContent = CSS; document.head.append(style); }
    if (phone && !nav) {
      sec = el('section', 'tab-field', 'hidden'); $('tab-sync').before(sec);
      nav = el('button', 'nav-field'); nav.type = 'button'; document.querySelector('nav [data-tab=sync]').before(nav);
      nav.onclick = () => { document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x === nav)); document.querySelectorAll('#app > section').forEach((x) => x.classList.toggle('hidden', x !== sec)); if (typeof stopCam === 'function') stopCam(); draw(true); };
      document.querySelectorAll('nav button').forEach((b) => { if (b !== nav) b.addEventListener('click', hide); });
    }
    if (!phone && !nav) { nav = el('button', 'btn-field', 'tvhide'); $('btn-tv').before(nav); nav.onclick = () => (sec ? shut() : show()); }
  }
  const hide = () => { if (sec) { sec.classList.add('hidden'); nav.classList.remove('on'); } };
  function show(no) {
    if (phone) { nav.click(); return; }
    if (no) open = no; if (!sec) { sec = el('div', 'md-panel', 'tvhide', '<div class="md-top"><b>Field</b><button id="md-x">Close</button></div><div id="md-tabs"></div><div id="md-body"></div>'); $('app').append(sec); $('md-x').onclick = shut; } nav.classList.add('on'); draw(true);
  }
  function shut() { if (sec && !phone) { sec.remove(); sec = null; nav.classList.remove('on'); } }
  function draw(force) {
    if (!nav) return; const list = [...parts.values()].sort((a, b) => a.order - b.order), n = total();
    nav.innerHTML = phone ? `Field${n ? `<span class="count">${n}</span>` : ''}` : 'Field' + badge(n);
    if (phone) { if (sec.classList.contains('hidden')) return; list.forEach((p) => { let b = $('md-' + p.no); if (!b) { b = el('div', 'md-' + p.no, 'md-card'); } if (b.parentNode !== sec || [...sec.children].indexOf(b) !== list.indexOf(p)) sec.insertBefore(b, sec.children[list.indexOf(p)] || null); paint(p, b, force); }); return; }
    if (!sec) return; if (!parts.has(open)) open = list[0] ? list[0].no : '';
    $('md-tabs').innerHTML = list.map((p) => { let k = 0; try { k = p.badge ? p.badge() || 0 : 0; } catch (e) { /* none */ } return `<button data-k="${p.no}" class="${p.no === open ? 'on' : ''}">${esc(p.title)}${badge(k)}</button>`; }).join('');
    $('md-tabs').querySelectorAll('button').forEach((b) => { b.onclick = () => { open = b.dataset.k; draw(true); $('md-body').scrollTop = 0; }; });
    let b = $('md-' + open); if (!b) { $('md-body').innerHTML = ''; b = el('div', 'md-' + open, 'md-card'); $('md-body').append(b); force = true; } if (parts.has(open)) paint(parts.get(open), b, force);
  }
  return {
    add(p) { build(); parts.set(p.no, p); draw(true); },
    drop(no) { const b = $('md-' + no); if (b) b.remove(); if (!parts.delete(no)) return; if (!parts.size) { if (phone) { if (!sec.classList.contains('hidden')) document.querySelector('nav [data-tab=scan]').click(); sec.remove(); } else shut(); sec = null; nav.remove(); nav = null; } else draw(true); },
    draw() { clearTimeout(drawn); drawn = setTimeout(() => draw(false), 60); }, now: () => draw(true), show
  };
}

// ---------- The tools one module gets. Everything made with them is undone when it stops. ----------
function tools(mod, c) {
  const undo = [], m = {
    no: mod.no, page: c.page, B: c.B, F: c.F, field: c.field, esc, hhmm, ymd: c.B.ymd,
    device: () => (typeof devName === 'function' || c.page !== 'start' ? devName() : 'Start page'), code: () => (c.page === 'start' ? 'START' : dev.code), who: () => (c.B.auth.currentUser || {}).email || '',
    onStop(fn) { undo.push(fn); return fn; },
    /** Changes one of the page's own functions. make(original, arguments) does the work. */
    wrap(name, make) { const was = window[name]; let on = true; if (typeof was !== 'function') throw new Error('Not on this page: ' + name); const now = function (...a) { return on ? make((...b) => was.apply(this, b.length ? b : a), a) : was.apply(this, a); }; window[name] = now; undo.push(() => { on = false; if (window[name] === now) window[name] = was; }); },
    on(t, ev, fn) { t.addEventListener(ev, fn); undo.push(() => t.removeEventListener(ev, fn)); },
    every(ms, fn) { const t = setInterval(() => { try { fn(); } catch (e) { m.bad(e); } }, ms); undo.push(() => clearInterval(t)); },
    css(text) { const s = document.createElement('style'); s.textContent = text; document.head.append(s); undo.push(() => s.remove()); },
    add(node, parent, before) { if (before) parent.insertBefore(node, before); else parent.append(node); undo.push(() => node.remove()); return node; },
    get: (k, d) => local.get(mod.no + '.' + k, d), put: (k, v) => local.set(mod.no + '.' + k, v),
    /** A part of the Field tab or panel: { title, badge: () => number, quiet: true if its number is not part of the total, draw: (box) => {} }. */
    part(p) { c.shell.add(Object.assign({ no: mod.no, order: +mod.no, bad: m.bad }, p)); undo.push(() => c.shell.drop(mod.no)); undo.push(c.field.watch(() => c.shell.draw())); m.wrap('render', (go) => { const r = go(); c.shell.draw(); return r; }); },
    draw: () => c.shell.draw(), now: () => c.shell.now(), show: () => c.shell.show(mod.no),
    /** A bar on top of the phone's screen until it is taken away. */
    banner(id, html, label, fn) { let b = document.getElementById('md-ban-' + id); if (!b) { b = document.createElement('div'); b.id = 'md-ban-' + id; b.className = 'md-ban'; document.getElementById('banners').before(b); undo.push(() => b.remove()); } const h = `<span>${html}</span><button>${esc(label)}</button>`; if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } b.querySelector('button').onclick = fn; }, unbanner(id) { const b = document.getElementById('md-ban-' + id); if (b) b.remove(); },
    bad(e) { console.warn('Module ' + mod.no, e); c.B.stats.error('Module ' + mod.no + ': ' + e.message); }
  };
  return { m, stop() { undo.reverse().forEach((fn) => { try { fn(); } catch (e) { /* already gone */ } }); undo.length = 0; } };
}

// ---------- Start ----------
let running = new Map(), core = null, switches = local.get('switch', {});
export const now = () => [...running.keys()];                          // for the checks
async function turn(mod, on) {
  if (!on) { const r = running.get(mod.no); running.delete(mod.no); if (r) r.stop(); return; }
  if (running.has(mod.no)) return;
  const t = tools(mod, core); running.set(mod.no, t);
  try { const f = await import('../mods/' + mod.file); if (running.get(mod.no) === t) await f.start(t.m); }
  catch (e) { t.stop(); t.m.bad(e); }                                  // it stays off on this page until the next opening
}
const all = () => MODS.filter((x) => x.on.includes(core.page)).forEach((x) => turn(x, isOn(switches, x.no)));
/** page: scanner, dashboard or start. bridge: gives lib/bridge.js, already loaded or not. */
export async function start(page, bridge) {
  if (/[?&]tv\b/.test(location.search)) return;
  let B; for (let n = 0; !B; n++) { try { B = await bridge(); } catch (e) { await new Promise((ok) => setTimeout(ok, Math.min(30000, 2000 * (n + 1)))); } }
  const F = await import('./fb/firebase-firestore.js');
  core = { page, B, F, shell: makeShell(page), field: null };
  let field = null; const lazy = {}; ['list', 'save', 'newId', 'watch'].forEach((k) => { lazy[k] = (...a) => { if (!field) field = makeField(B, F, page, () => dev.code); return field[k](...a); }; }); core.field = lazy;
  all();
  // the switches, for every device at once
  let off = null, user = null, wait = 5000;
  const listen = () => { if (off) { off(); off = null; } if (!user) return; off = F.onSnapshot(F.doc(B.db, 'mods', 'switch'), (s) => { B.counted(1, 0); if (s.metadata.fromCache && !s.exists()) return; switches = (s.data() || {}).on || {}; local.set('switch', switches); all(); }, () => { off = null; setTimeout(listen, wait); wait = Math.min(60000, wait * 2); }); };
  const A = await import('./fb/firebase-auth.js'); A.onAuthStateChanged(B.auth, (u) => { user = u; listen(); });
}
export async function setSwitch(B, F, no, on) { await F.setDoc(F.doc(B.db, 'mods', 'switch'), { on: { [no]: on } }, { merge: true }); B.counted(0, 1); }
