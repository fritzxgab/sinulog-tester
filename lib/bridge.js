/*
 * bridge.js: connects the Tester pages to Firebase (project sinulog-tester). Test runs only.
 *
 * How it works, in plain words
 *  - Every scan and every dashboard action is one small record ("event") in Firestore. Its ID is made on the phone or laptop, so sending it
 *    twice still counts once. Records are only added, never edited.
 *  - Every open page is told about new records at once, and works out the day itself with the tracker's own rules (lib/rules.js),
 *    in the order the server received them. All pages therefore show the same picture.
 *  - Nothing here talks to the real tracker or writes to a spreadsheet.
 *
 * In Firestore: events/<id> · roster/test (the test volunteers) · settings/main · notes/<id> · probes/<id> and speedRuns/<id> (speed test)
 *  days/<day> is the saved picture of a day; it can always be worked out again from the events.
 *  stats/<day and device>: how fast the app was, times and counts only (lib/stats.js).
 *  Who can get in is decided by the access rule in the Firebase console, not here.
 */
import { initializeApp } from './fb/firebase-app.js';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut as fbSignOut, onAuthStateChanged }
  from './fb/firebase-auth.js';
import { initializeFirestore, memoryLocalCache, connectFirestoreEmulator, collection, doc, query, where, orderBy, limit,
  onSnapshot, getDocsFromServer as getDocs, getDocFromServer, setDoc, writeBatch, serverTimestamp, Timestamp, Bytes, documentId }
  from './fb/firebase-firestore.js';
import { createEngine, RULES_VERSION } from './rules.js';
import { createStats, deviceKind } from './stats.js';
import { SAMPLE } from './sample.js';

export const VERSION = '1.7';
export { RULES_VERSION };
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);        // checks on a developer's own computer use a pretend Firebase
const app = initializeApp({
  apiKey: 'AIzaSyDzsuJzsQf_bqkxTfOPgi_LG7xJPq-uX_o', authDomain: 'sinulog-tester.firebaseapp.com', projectId: 'sinulog-tester',
  storageBucket: 'sinulog-tester.firebasestorage.app', messagingSenderId: '31081845331', appId: '1:31081845331:web:f2afe92abebf2f4f792ca6'
}, (LOCAL && new URL(import.meta.url).searchParams.get('dev')) || undefined);   // the stress test runs many pretend devices in one page
export const auth = getAuth(app); auth.languageCode = 'en';
export const db = initializeFirestore(app, { localCache: memoryLocalCache() });
if (LOCAL) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8088); }

const WAIT_MS = 20000;
/** The date in the Philippines (always 8 hours ahead of UTC), as 2027-01-17. */
export const ymd = (t) => new Date(new Date(t).getTime() + 28800000).toISOString().slice(0, 10);
const fail = (message, code) => Object.assign(new Error(message), { code: code || '' });
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(fail('Could not reach Firebase')), ms); })]).finally(() => clearTimeout(t)); };
export function why(e) {
  const c = String((e && e.code) || '');
  if (/popup-closed|cancelled-popup/.test(c)) return 'The Google window was closed before it finished. Try again.';
  if (/popup-blocked/.test(c)) return 'The browser blocked the Google window. Allow pop-ups for this page, then try again.';
  if (/permission-denied/.test(c)) return 'This Google Account is not approved for Tester.';
  if (/resource-exhausted/.test(c)) return 'The free daily limit of Firebase is used up. It resets in the afternoon, Philippine time.';
  if (/network|unavailable/.test(c)) return 'No connection. Check the internet, then try again.';
  return (e && e.message) || 'Something went wrong';
}

// ---------- How the app is doing: kept on this device, sent as one small record at most every 15 minutes ----------
export const stats = createStats();
const PAGE = /\/scanner\//.test(location.pathname || '') ? 'Scanner' : /\/dashboard\//.test(location.pathname || '') ? 'Dashboard' : 'Start page', STATS_MS = 900000;
const mem = {}, box = { get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* no storage */ } } };
const myId = () => { let i = box.get('tester.device'); if (!i) { i = Math.random().toString(36).slice(2, 8); box.set('tester.device', i); } return i; };
let statsDay = ymd(Date.now()), statsSent = 0, asked = 0;
const statsKey = () => 'tester.stats.' + PAGE + '.' + statsDay;
try { const x = JSON.parse(box.get(statsKey()) || 'null'); if (x && x.t) stats.load(x); } catch (e) { /* start empty */ }
const keepStats = () => box.set(statsKey(), JSON.stringify(stats.data()));
/** Saves this device's numbers in Firebase. now = at once, when someone asked for them. */
export async function sendStats(now) {
  keepStats();
  if (slots.has('stats') || !stats.changed() || !auth.currentUser || (typeof navigator !== 'undefined' && navigator.onLine === false) || (!now && Date.now() - statsSent < STATS_MS)) return;
  statsSent = Date.now(); const day = statsDay;
  stats.add('writes', 1); const body = JSON.parse(JSON.stringify(stats.data())); stats.kept();
  await within(once('stats', () => setDoc(doc(db, 'stats', day + '_' + myId() + '_' + PAGE.replace(' ', '')), Object.assign(body, { day, page: PAGE, device: myId(), kind: deviceKind(), version: VERSION, at: serverTimestamp() }))), WAIT_MS);
}
const tick = () => { setTimeout(tick, 60000);
  if (statsDay !== ymd(Date.now())) { const go = sendStats(true).catch(() => {}); go.then(() => { statsDay = ymd(Date.now()); stats.load({ t: {}, c: {}, e: {} }); }); } else sendStats().catch(() => {}); };
statsSent = Date.now() - STATS_MS + 120000;                                    // the first time after 2 minutes
setTimeout(tick, 60000);
if (typeof window !== 'undefined') {
  let gone = 0; const lost = () => { if (!gone) { gone = Date.now(); stats.add('lost'); } }, back = () => { if (gone) { stats.add('lostMs', Date.now() - gone); gone = 0; } };
  addEventListener('offline', lost); addEventListener('online', back); if (navigator.onLine === false) lost();
  addEventListener('pagehide', keepStats); document.addEventListener('visibilitychange', () => { if (document.hidden) sendStats().catch(() => {}); });
  addEventListener('error', (e) => stats.error('Page error: ' + e.message)); addEventListener('unhandledrejection', (e) => stats.error('Page error: ' + ((e.reason && e.reason.message) || e.reason)));
  try { new PerformanceObserver((l) => l.getEntries().forEach((x) => { if (x.duration > 200) stats.time('freeze', x.duration); })).observe({ type: 'longtask', buffered: true }); } catch (e) { /* not in this browser */ }
  const nav = () => { const n = performance.getEntriesByType('navigation')[0]; if (n && n.loadEventEnd) stats.time('load', n.loadEventEnd); };
  if (document.readyState === 'complete') setTimeout(nav, 0); else addEventListener('load', () => setTimeout(nav, 0));
}
/** Asks every open device to send its numbers now. */
export async function askStats() { asked = Date.now(); await sendStats(true); await within(setDoc(doc(db, 'settings', 'main'), { collect: asked }, { merge: true }), WAIT_MS); count(0, 1); }
export async function readStats(day) { const s = await within(getDocs(query(collection(db, 'stats'), where('day', '==', day))), WAIT_MS); count(Math.max(1, s.size), 0); return s.docs.map((x) => Object.assign({}, x.data(), { at: x.data().at ? x.data().at.toMillis() : 0 })); }

// ---------- Usage counter (this device only) ----------
const useKey = () => 'tester.use.' + ymd(Date.now());
function count(reads, writes) {
  try { const u = JSON.parse(localStorage.getItem(useKey()) || '{"r":0,"w":0}'); u.r += reads; u.w += writes; localStorage.setItem(useKey(), JSON.stringify(u)); } catch (e) { /* no storage */ }
  if (reads) stats.add('reads', reads); if (writes) stats.add('writes', writes);
}
export function usage() { try { return JSON.parse(localStorage.getItem(useKey()) || '{"r":0,"w":0}'); } catch (e) { return { r: 0, w: 0 }; } }
export const counted = count;

// ---------- Sign-in ----------
let known; const knownP = new Promise((ok) => onAuthStateChanged(auth, (u) => { const was = known; known = u || null; ok(); if ((was && was.uid) !== (known && known.uid)) stop(); }));
export async function signedIn() { await knownP; return auth.currentUser; }
export async function signIn(testEmail) {
  try {
    if (LOCAL) { await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: testEmail || 'tester', email: (testEmail || 'tester') + '@example.com', email_verified: true }))); }
    else { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); await signInWithPopup(auth, p); }
  } catch (e) { throw fail(why(e), e.code); }
  return auth.currentUser.email;
}
/** What closing and opening the app does: the live connection starts again. */
export async function reopen() { stop(); return open(); }
export async function signOut() { stop(); await fbSignOut(auth); }

// ---------- The live picture ----------
// Laptops listen to every new event. Phones don't: they listen to one record, days/<day>, the "saved picture" of the day so far, and add
// their own scans on top. Any device that opens starts from the saved picture and reads only what came after it. Without this, every
// phone read the whole day again each time it was opened, and a busy day went over Firebase's free limit (stress test, 25 Dec 2026).
let role = /\/scanner\//.test(location.pathname || '') ? 'phone' : 'laptop';
export function setRole(r) { role = r; }
const FAST = LOCAL && /fast/.test(location.search);               // the checks don't wait minutes
const SAVE_MS = FAST ? 2500 : 90000, SAFE_MS = FAST ? 500 : 10000, STALE_MS = FAST ? 6000 : 240000;       // how often the picture is saved · leave out the last seconds · when a phone looks for news itself
let live = null;                       // { day, engine, base (the saved picture in use), from (its last event), after: Map of newer events, ... }
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const tell = () => listeners.forEach((fn) => fn());
function stop() { if (!live) return; const L = live, e = fail('Could not reach Firebase', 'RESTART'); live = null; clearTimeout(L.saver); L.off.forEach((f) => f()); L.no(e); L.waiting.forEach((w) => w.no(e)); }
const order = (a, b) => a.srv - b.srv || (a.seq || 0) - (b.seq || 0) || (a.id < b.id ? -1 : 1);
const evCol = () => collection(db, 'events'), mine = (L, e) => e.day === L.day || e.day === 'setup' || e.card;
const toEvent = (s) => { const x = s.data(); return Object.assign({}, x, { id: s.id, srv: x.srv ? x.srv.toMillis() : 0 }); };

async function pack(text) {
  if (typeof CompressionStream === 'undefined') return { text };
  return { zip: Bytes.fromUint8Array(new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())) };
}
async function unpack(d) {
  if (d.text) return d.text;
  if (!d.zip || typeof DecompressionStream === 'undefined') return '';
  return new Response(new Blob([d.zip.toUint8Array()]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
/** Everything the picture depends on besides the events. If any of it changes, every device starts again. */
const keyOf = (L) => [VERSION, RULES_VERSION, L.settings.epoch || 0, L.settings.mainIc || '', L.rosterAt].join('|');

function start() {
  const day = ymd(Date.now()), L = { day, phone: role === 'phone', engine: createEngine(), base: '', from: 0, savedAt: 0, after: new Map(), roster: [], rosterAt: 0, settings: {}, applied: [], dirty: true, off: [], waiting: new Set(), heard: null, own: new Map() };
  live = L; const began = performance.now();
  L.ready = new Promise((ok, no) => { L.ok = ok; L.no = no; });
  L.ready.catch(() => {});
  const bad = (e) => { const x = fail(why(e), e.code === 'permission-denied' ? 'NOT_OFFICER' : ''); L.no(x); L.waiting.forEach((w) => w.no(x)); if (live === L) stop(); };
  L.bad = bad;
  const all = { includeMetadataChanges: true };                              // without this, a page that reopens can wait forever for "nothing new"
  const one = (ref, take, also) => new Promise((ok) => { let last; L.off.push(onSnapshot(ref, all, (s) => {
    if (s.metadata.fromCache && !s.exists()) return;
    const d = s.exists() ? s.data() : {}, text = JSON.stringify([d.epoch, d.mainIc, d.at && d.at.toMillis(), d.upto]);
    if (also) also(d, last === undefined);
    if (text === last) return;
    const first = last === undefined; last = text; count(1, 0); take(d, first); ok();
  }, bad)); });
  const again = () => { if (live !== L) return; stop(); tell(); };             // the list or the settings changed: start again
  (async () => {
    await Promise.all([one(doc(db, 'roster', 'test'), (d, first) => { L.roster = d.list || []; L.rosterAt = d.at ? d.at.toMillis() : 0; if (!first) again(); }),
      one(doc(db, 'settings', 'main'), (d, first) => { L.settings = d; if (!first) again(); }, (d, first) => { if (first) asked = Math.max(asked, d.collect || 0); else if (d.collect > asked) { asked = d.collect; setTimeout(() => sendStats(true).catch(() => {}), Math.random() * 2000); } })]);
    let picture = null;
    await one(doc(db, 'days', day), (d, first) => { if (first) picture = d; else newer(L, d).catch(() => {}); });
    if (await use(L, picture)) stats.add('quick'); else { await readAll(L); stats.add('full'); }
    if (live !== L) return;
    if (!L.phone) {
      let first = true;
      await new Promise((ok) => L.off.push(onSnapshot(query(evCol(), where('srv', '>', Timestamp.fromMillis(L.from))), all, (s) => {
        const ch = s.docChanges(); let news = false;
        ch.forEach((c) => { if (c.type === 'removed') return; const e = toEvent(c.doc); if (!e.srv || c.doc.metadata.hasPendingWrites) return; count(1, 0); if (mine(L, e) && !L.after.has(e.id)) { if (!first && e.kind === 'scan' && e.sent) stats.time('trip', Math.max(0, Date.now() - Date.parse(e.sent))); L.after.set(e.id, e); news = true; L.heard = { srv: Math.max(e.srv, L.heard ? L.heard.srv : 0), at: Date.now() }; } });
        if (first && !s.metadata.fromCache) { first = false; if (!ch.length) count(1, 0); ok(); }
        if (news) { settle(L); tell(); }
      }, bad)));
      const saver = () => { L.saver = setTimeout(() => save(L).catch(() => {}).finally(() => { if (live === L) saver(); }), SAVE_MS + Math.random() * SAVE_MS / 6); }; saver();
    }
    stats.time('open', performance.now() - began); L.ok();
  })().catch(bad);
}
/** Starts from a saved picture. False if it can't be used. */
async function use(L, d) {
  if (!d || !d.upto || d.key !== keyOf(L)) return false;
  const text = await unpack(d); if (!text) return false;
  L.base = text; L.from = d.upto; L.savedAt = d.at ? d.at.toMillis() : 0; L.dirty = true;
  [...L.after.values()].forEach((e) => { if (e.srv <= L.from) L.after.delete(e.id); });
  return true;
}
async function newer(L, d) {
  if (live !== L || !d.upto) return;
  if (!L.phone) { if (d.upto >= L.from && d.key === keyOf(L)) L.savedAt = d.at ? d.at.toMillis() : 0; return; }          // a laptop already has the news
  if (d.upto >= L.from && await use(L, d)) { L.after.clear(); tell(); }
}
/** No saved picture yet: reads the day's events, the lasting ones (walk-ins, pins, places) and earlier Spare ID cards, once. */
async function readAll(L) {
  const lists = await Promise.all([where('day', '==', 'setup'), where('day', '==', L.day), where('card', '==', true)].map((w) => ask(query(evCol(), w))));
  L.base = ''; L.dirty = true; L.from = Date.now() - 86400000;
  lists.forEach((l) => l.forEach((e) => { if (e.srv) { L.after.set(e.id, e); } }));
  const top = Math.max(0, ...[...L.after.values()].map((e) => e.srv));
  if (top) L.from = top - 1;
  L.savedAt = 0;
}
async function ask(q) { const s = await within(getDocs(q), WAIT_MS); count(Math.max(1, s.size), 0); return s.docs.map(toEvent); }
/** Saves the picture for the other devices, leaving out the last seconds in case something is still on its way. */
async function save(L, all) {
  if (slots.has('days') || live !== L || !L.after.size || Date.now() - L.savedAt < SAVE_MS * .7) return;
  const top = L.heard ? L.heard.srv + (Date.now() - L.heard.at) : Date.now(), list = [...L.after.values()].filter((e) => all || e.srv <= top - SAFE_MS).sort(order);
  if (!list.length) return;
  const t0 = performance.now(), e = createEngine(); rebase(L, e); list.forEach((x) => e.apply(x));
  const text = JSON.stringify(e.save()), upto = list[list.length - 1].srv, t1 = performance.now(), body = await pack(text); stats.time('picture', t1 - t0); stats.add('kb', Math.ceil((body.zip ? body.zip.toUint8Array().length : text.length) / 1024));
  if (live !== L || upto <= L.from && L.base) return;
  if (slots.has('days')) return;
  await within(once('days', () => setDoc(doc(db, 'days', L.day), Object.assign(body, { key: keyOf(L), upto, at: serverTimestamp() }))), WAIT_MS); count(0, 1);
  if (live !== L) return;
  L.savedAt = Date.now(); L.base = text; L.from = upto; list.forEach((x) => L.after.delete(x.id)); L.dirty = true;
}
/** A phone that has had no new picture for a while (no laptop is open) looks for news itself, and saves the picture for the others. */
async function catchUp(L, now) {
  if (!L.phone || L.looking || (!now && Date.now() - Math.max(L.savedAt, L.lookedAt || 0) < STALE_MS)) return;
  L.looking = true;
  try {
    (await ask(query(evCol(), where('srv', '>', Timestamp.fromMillis(L.from))))).forEach((e) => { if (mine(L, e)) { L.after.set(e.id, e); L.dirty = true; } });
    L.lookedAt = Date.now(); if (!now) await save(L);
  } finally { L.looking = false; }
}
// Firebase keeps a save that got no answer and sends it by itself when data flows again. So a retry must wait for the first one, never send a
// second: 2 hours of bars without data made 23,000 saves in one minute (stress test, 25 Dec 2026).
const flying = new Map(), landed = new Set();
/** Sends these events once. Gives the promises to wait for, also for those already on their way. */
function launch(L, list) {
  const go = list.filter((e) => !flying.has(e.id));
  for (let i = 0; i < go.length; i += 400) {
    const part = go.slice(i, i + 400), b = writeBatch(db), t0 = performance.now(), by = auth.currentUser.email;
    part.forEach((e, k) => { const x = JSON.parse(JSON.stringify(Object.assign({}, e, { seq: i + k, by }))); delete x.id; b.set(doc(db, 'events', e.id), Object.assign(x, { srv: serverTimestamp() })); });   // plain values only
    const p = b.commit().then(() => {
      part.forEach((e) => { landed.add(e.id); if (L.phone && mine(L, e)) L.own.set(e.id, Object.assign({}, e, { by, srv: Date.now() })); });
      const n = part.filter((e) => e.kind === 'scan').length; if (n) { stats.time('send', performance.now() - t0); stats.add('scans', n); stats.add('bigQueue', n); part.forEach((e) => { if (e.sent) stats.time('held', Math.max(0, Date.parse(e.sent) - Date.parse(e.at))); }); }
      count(0, part.length);
    }).finally(() => part.forEach((e) => flying.delete(e.id)));
    p.catch(() => {}); part.forEach((e) => flying.set(e.id, p));
  }
  return [...new Set(list.map((e) => flying.get(e.id)))];
}
/** One save at a time for things that are made again and again (the picture, the numbers): while one is on its way, no second is made. */
const slots = new Map();
const once = (key, make) => { if (slots.has(key)) return slots.get(key); const p = make().finally(() => slots.delete(key)); p.catch(() => {}); slots.set(key, p); return p; };
function settle(L) { const done = L.engine.results(); L.waiting.forEach((w) => { if (w.ids.every((id) => L.after.has(id) || done[id])) w.ok(); }); }
function rebase(L, e) { e.reset(L.roster, L.settings.mainIc ? { 'Main Incident Commander': L.settings.mainIc } : {}); if (L.base) e.load(JSON.parse(L.base)); }

/** The engine, brought up to date. New events that come last are simply added; anything else starts again from the saved picture. */
function engine(L) { const t = performance.now(); try { return bring(L); } finally { busyMs += performance.now() - t; } }
let busyMs = 0;
/** Milliseconds this device has spent working out days (for the stress test). */
export const work = () => busyMs;
function bring(L) {
  const all = [...L.after.values()].sort(order), n = L.applied.length;
  if (L.phone && L.own.size) {                                                // this phone's own scans, until the saved picture has them
    const have = new Set(all.map((e) => e.id)); let last = all.length ? all[all.length - 1].srv : L.from;
    [...L.own.values()].forEach((e) => { if (!have.has(e.id)) all.push(Object.assign({}, e, { srv: Math.max(++last, e.srv) })); });
  }
  if (L.dirty || all.length < n || L.applied.some((id, i) => all[i].id !== id)) { rebase(L, L.engine); stats.add('rebuilt'); L.applied = []; L.dirty = false; const done = L.engine.results(); [...L.own.keys()].forEach((id) => { if (done[id]) L.own.delete(id); }); }
  for (let i = L.applied.length; i < all.length; i++) { L.engine.apply(all[i]); L.applied.push(all[i].id); }
  return L.engine;
}
async function open() {
  if (!(await signedIn())) throw fail('Sign in again', 'SIGN_IN');
  if (live && live.day !== ymd(Date.now())) stop();                            // a new day
  if (!live) start();
  const L = live;
  await within(L.ready, WAIT_MS);
  return L;
}
/** Sends new events together. A laptop waits until it has them back from the server; a phone adds its own to its picture at once. */
async function send(L, list) {
  const done = engine(L).results(), fresh = list.filter((e) => !L.after.has(e.id) && !L.own.has(e.id) && !landed.has(e.id) && !done[e.id]);
  stats.add('again', list.filter((e) => e.kind === 'scan').length - fresh.filter((e) => e.kind === 'scan').length);
  const here = L.phone ? [] : list.filter((e) => mine(L, e)).map((e) => e.id);
  let w; const back = new Promise((ok, no) => { w = { ids: here, ok, no }; L.waiting.add(w); });
  back.catch(() => {});
  try {
    if (fresh.length) try { await within(Promise.all(launch(L, fresh)), WAIT_MS); } catch (e) { throw fail(why(e), e.code === 'permission-denied' ? 'NOT_OFFICER' : ''); }
    settle(L);
    await within(back, WAIT_MS);
  } finally { L.waiting.delete(w); }
}
const SETUP = ['saveLayout', 'savePlace', 'removePlace', 'addBaseRole', 'removeBaseRole'];
const newId = () => 'OP-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
const goodId = (id) => String(id || '').replace(/[^A-Za-z0-9*@._-]/g, '-').slice(0, 120) || newId();

/** "Same as yesterday" needs the last earlier day's Active places: they travel with the event, so every page agrees. */
async function earlierDay(L) {
  const last = await ask(query(evCol(), where('statusDay', '<', L.day), orderBy('statusDay', 'desc'), limit(1)));
  if (!last.length) return null;
  const day = last[0].statusDay, r = await workOut(L, day), s = r.engine.statuses(Date.parse(day + 'T23:00:00+08:00'), day);
  return { day, codes: Object.keys(s).filter((c) => s[c].status === 'Active') };
}
/** Any day, worked out from its own events. */
async function workOut(L, day) {
  const [list, setup] = await Promise.all([ask(query(evCol(), where('day', '==', day))), ask(query(evCol(), where('day', '==', 'setup')))]), end = Date.parse(day + 'T23:59:59+08:00'), e = createEngine();
  e.reset(L.roster, L.settings.mainIc ? { 'Main Incident Commander': L.settings.mainIc } : {});
  [...setup.filter((x) => x.srv <= end || x.kind !== 'op'), ...list].sort(order).forEach((x) => e.apply(x));
  return { engine: e, events: list };
}
async function opEvent(L, action, data, id, at, device) {
  const e = { id: goodId(id), kind: 'op', action, data: Object.assign({}, data), at: at ? new Date(at).toISOString() : new Date().toISOString(), device, day: SETUP.includes(action) ? 'setup' : L.day };
  delete e.data.device; delete e.data.opId;
  if (action === 'status' || action === 'sameAsYesterday') e.statusDay = L.day;
  if (action === 'sameAsYesterday') e.prev = await earlierDay(L);
  return e;
}
const answer = (r) => { if (!r) throw fail('No answer yet. Try again'); if (!r.ok) throw Object.assign(fail(r.error), { refused: true }); return r; };
const DAY_OPS = ['deploy', 'callBack', 'callBackAll', 'moveAll', 'sameAsYesterday', 'assignBase', 'startRun', 'endRun', 'createTeam', 'removeTeam', 'standby', 'swap', 'status'];
/** Walk-ins are made-up people: only these fields are ever sent. No health details, birthday, address or emergency contact. */
const SAFE = ['Family Name', 'First Name', 'Middle Initial', 'Suffix', 'Nickname', 'Type', 'Category', 'Mobile', 'Under 18', 'Sex'];
const safe = (f) => { const o = {}; SAFE.forEach((k) => { if (f && f[k] !== undefined && f[k] !== null) o[k] = String(f[k]).slice(0, 80); }); return o; };

/** The same requests the scanner and the dashboard send to the real tracker, answered from Firebase. */
export async function handle(action, d) {
  if (!d.opId) d = Object.assign({}, d, { opId: newId() });                    // the same ID if it has to be tried again
  const t0 = performance.now(), act = action === 'batch' || DAY_OPS.includes(action) || SETUP.includes(action);
  for (let n = 0; ; n++) {
    try { const r = await answerFor(action, d); if (act) { stats.time('action', performance.now() - t0); (r.results || []).forEach((x) => { if (!x.ok) stats.add('refused'); }); } return r; }
    catch (e) { if (e.code === 'RESTART' && n <= 2) continue; if (e.refused) stats.add('refused'); else if (e.code !== 'SIGN_IN') stats.error(e.message); throw e; }
  }    // the live connection was restarted meanwhile: once more
}
const timed = (fn) => { const t = performance.now(); try { return fn(); } finally { stats.time('update', performance.now() - t); if (live) stats.add('records', Object.keys(live.engine.results()).length); } };
async function answerFor(action, d) {
  const L = await open(), device = String(d.device || 'Phone').slice(0, 60), now = () => Date.now();
  const pass = () => ({ token: 'firebase', exp: Date.now() + 60 * 86400000 });
  switch (action) {
    case 'sync': { await catchUp(L).catch((e) => { if (e.code === 'NOT_OFFICER') throw e; }); const p = timed(() => engine(L).phone(now())); if (!p.roster.some((x) => x.type === 'Test Volunteer')) throw fail('No test volunteers yet. Open the Tester start page and press "Load from the tracker"'); return d.rev && d.rev === p.rev ? { same: true, rev: p.rev, session: pass() } : Object.assign(p, { session: pass() }); }
    case 'bootstrap': return Object.assign(engine(L).laptop(now()), { officer: auth.currentUser.email, session: pass() });
    case 'summary': case 'summaryFull': {                           // made-up numbers: Tester never reads the masterlist
      const r = JSON.parse(JSON.stringify(action === 'summary' ? SAMPLE.phone : SAMPLE.full)), t = new Date(now()).toISOString();
      r.version = RULES_VERSION; r.status = { ok: true, text: 'Practice numbers: these people are made up. The real Summary is in the tracker.' };
      if (r.maintainer) { r.maintainer.refresh = r.maintainer.job = t; r.maintainer.history = [[t, 'Example: Training Attendance, 3 rows added']]; }
      return r;
    }
    case 'onDuty': return timed(() => engine(L).today(now()));
    case 'upload': {
      const people = (d.walkins || []).map((w) => ({ id: goodId('W-' + w.id), kind: 'walkin', pid: w.id, fields: safe(w.fields), consent: w.consent || {}, at: new Date(w.at || Date.now()).toISOString(), day: 'setup', device }));
      const ups = (d.updates || []).map((u) => ({ id: goodId(u.changeId), kind: 'update', pid: u.id, fields: safe(u.fields), consent: u.consent || null, at: new Date().toISOString(), day: 'setup', device }));
      const links = (d.links || []).map((l) => ({ id: goodId(l.linkId), kind: 'link', card: l.card, holder: l.holder, at: l.start, day: 'setup', device }));
      const scans = (d.scans || []).map((s) => { const vid = String(s.id || '').trim().toUpperCase(), e = { id: goodId(s.scanId), kind: 'scan', vid, at: s.time, action: s.action || '', note: s.note || '', day: ymd(s.time), device: String(s.device || device), sent: new Date().toISOString() }; if (/SLV\*\d+$/.test(vid)) e.card = true; return e; });
      const list = people.concat(ups, links, scans);
      if (list.length) await send(L, list);
      const r = engine(L).results(), res = (x) => x.map((e) => r[e.id] || { ok: true });
      return { walkins: res(people), updates: res(ups), links: res(links), views: { added: 0 }, scans: { added: scans.length, skipped: 0 }, people: [], session: pass() };
    }
    case 'batch': {
      const list = []; for (const o of d.ops || []) list.push(await opEvent(L, o.action, o.data, o.opId, o.at, device));
      await send(L, list);
      const e = engine(L), r = e.results();
      return { results: list.map((x, i) => { const y = r[x.id]; return Object.assign({ opId: d.ops[i].opId, warnings: [] }, y || { ok: false, error: 'No answer yet. Try again' }); }), now: e.today(now()) };
    }
    case 'notes': {
      const b = writeBatch(db), items = (d.items || []).slice(0, 200);
      items.forEach((x) => b.set(doc(db, 'notes', goodId(x.id)), { day: x.day || L.day, at: new Date(x.at).toISOString(), text: String(x.text).slice(0, 500), ack: x.ack ? new Date(x.ack).toISOString() : '', by: x.ack ? auth.currentUser.email : '', device }, { merge: true }));
      if (items.length) { await within(once('notes ' + items.map((x) => x.id + (x.ack ? '+' : '')).join(), () => b.commit().then(() => count(0, items.length))), WAIT_MS); }
      return { saved: items.length };
    }
    case 'noteHistory': { const s = await within(getDocs(query(collection(db, 'notes'), orderBy('at', 'desc'), limit(100))), WAIT_MS); count(Math.max(1, s.size), 0); return { items: s.docs.map((x) => x.data()) }; }
    default: {
      if (!SETUP.includes(action) && !DAY_OPS.includes(action)) throw fail('This is not part of Tester.');
      const e = await opEvent(L, action, d, d.opId, null, device);
      await send(L, [e]);
      const eng = engine(L), r = Object.assign({}, answer(eng.results()[e.id]));
      if (DAY_OPS.includes(action)) r.now = eng.today(now());
      return r;
    }
  }
}

// ---------- For the modules (lib/mods.js) ----------
/** A phone gets everything new at once, once in a while when the officer asks for it. */
export async function fresh() { const L = await open(); await catchUp(L, true); }
/** Today's scans, deployments and statuses, from what this device has already. */
export async function dayLog() { const L = await open(), e = engine(L); return { scans: e.scans(Date.now()), moves: e.moves(Date.now(), L.day), marks: e.marks(Date.now(), L.day) }; }
/** Removes the events whose ID starts with these letters (the practice day). Every device starts again. */
export async function removeEvents(start) {
  const s = await within(getDocs(query(evCol(), where(documentId(), '>=', start), where(documentId(), '<', start + '\uf8ff'))), WAIT_MS); count(Math.max(1, s.size), 0);
  for (let i = 0; i < s.docs.length; i += 400) { const b = writeBatch(db), part = s.docs.slice(i, i + 400); part.forEach((x) => b.delete(x.ref)); await within(b.commit(), WAIT_MS); count(0, part.length); }
  if (s.size) { await within(setDoc(doc(db, 'settings', 'main'), { epoch: Date.now() }, { merge: true }), WAIT_MS); count(0, 1); }
  return s.size;
}

// ---------- For the start page and the day check ----------
export async function liveDay() { const L = await open(), e = engine(L); return { day: L.day, scans: e.scans(Date.now()), roster: L.roster, mainIc: L.settings.mainIc || '' }; }
export async function dayReport(day) { const t0 = performance.now(), L = await open(), r = await workOut(L, day), now = Date.now(); stats.time('hours', performance.now() - t0); return { events: r.events, times: r.engine.times(now, day), results: r.engine.scanResults(now, day) }; }
export async function saveRoster(list) { await within(setDoc(doc(db, 'roster', 'test'), { list, at: serverTimestamp() }), WAIT_MS); count(0, 1); }
export async function saveMainIc(id) { await within(setDoc(doc(db, 'settings', 'main'), { mainIc: id }, { merge: true }), WAIT_MS); count(0, 1); }
/** Removes one day's test events (or the layouts and places, with day = 'setup'). */
export async function clearDay(day) {
  const s = await within(getDocs(query(evCol(), where('day', '==', day))), WAIT_MS); count(Math.max(1, s.size), 0);
  for (let i = 0; i < s.docs.length; i += 400) { const b = writeBatch(db), part = s.docs.slice(i, i + 400); part.forEach((x) => b.delete(x.ref)); await within(b.commit(), WAIT_MS); count(0, part.length); }
  await within(setDoc(doc(db, 'settings', 'main'), { epoch: Date.now() }, { merge: true }), WAIT_MS); count(0, 1);   // every device starts again
  return s.size;
}
/** Checks that this account is approved: saves a small note and reads it back. Returns the seconds it took. */
export async function checkAccess() {
  const u = await signedIn(); if (!u) throw fail('Sign in first', 'SIGN_IN');
  const ref = doc(db, 'testerChecks', u.uid), t0 = performance.now();
  try { await within(setDoc(ref, { version: VERSION, at: serverTimestamp() }), WAIT_MS); await within(getDocFromServer(ref), WAIT_MS); count(1, 1); }
  catch (e) { throw fail(why(e), e.code); }
  return (performance.now() - t0) / 1000;
}
