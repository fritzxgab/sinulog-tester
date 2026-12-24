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
 *  Who can get in is decided by the access rule in the Firebase console, not here.
 */
import { initializeApp } from './fb/firebase-app.js';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut as fbSignOut, onAuthStateChanged }
  from './fb/firebase-auth.js';
import { initializeFirestore, memoryLocalCache, connectFirestoreEmulator, collection, doc, query, where, orderBy, limit,
  onSnapshot, getDocs, getDocFromServer, setDoc, writeBatch, serverTimestamp }
  from './fb/firebase-firestore.js';
import { createEngine, RULES_VERSION } from './rules.js';

export const VERSION = '1.0';
export { RULES_VERSION };
const app = initializeApp({
  apiKey: 'AIzaSyDzsuJzsQf_bqkxTfOPgi_LG7xJPq-uX_o', authDomain: 'sinulog-tester.firebaseapp.com', projectId: 'sinulog-tester',
  storageBucket: 'sinulog-tester.firebasestorage.app', messagingSenderId: '31081845331', appId: '1:31081845331:web:f2afe92abebf2f4f792ca6'
});
export const auth = getAuth(app); auth.languageCode = 'en';
export const db = initializeFirestore(app, { localCache: memoryLocalCache() });
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);        // checks on a developer's own computer use a pretend Firebase
if (LOCAL) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8088); }

const TZ = 'Asia/Manila', WAIT_MS = 20000;
export const ymd = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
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

// ---------- Usage counter (this device only) ----------
const useKey = () => 'tester.use.' + ymd(Date.now());
function count(reads, writes) {
  try { const u = JSON.parse(localStorage.getItem(useKey()) || '{"r":0,"w":0}'); u.r += reads; u.w += writes; localStorage.setItem(useKey(), JSON.stringify(u)); } catch (e) { /* no storage */ }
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
export async function signOut() { stop(); await fbSignOut(auth); }

// ---------- The live picture ----------
let live = null;                       // { day, engine, setup: Map, today: Map, roster, settings, applied: [] , ready }
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function stop() { if (live) { live.off.forEach((f) => f()); live = null; } }
const order = (a, b) => a.srv - b.srv || (a.seq || 0) - (b.seq || 0) || (a.id < b.id ? -1 : 1);

function start() {
  const day = ymd(Date.now()), L = { day, engine: createEngine(), setup: new Map(), today: new Map(), cards: new Map(), roster: [], settings: {}, applied: [], dirty: true, off: [], got: {}, waiting: new Set(), error: null };
  live = L;
  L.ready = new Promise((ok, no) => { L.ok = ok; L.no = no; });
  L.ready.catch(() => {});
  const bad = (e) => { L.error = fail(why(e), e.code === 'permission-denied' ? 'NOT_OFFICER' : ''); L.no(L.error); L.waiting.forEach((w) => w.no(L.error)); if (live === L) stop(); };
  const step = (name) => { L.got[name] = true; if (['setup', 'today', 'cards', 'roster', 'settings'].every((k) => L.got[k])) L.ok(); };
  const events = (name, q) => onSnapshot(q, (s) => {
    let news = false;
    s.docChanges().forEach((c) => {
      if (!s.metadata.fromCache && !c.doc.metadata.hasPendingWrites) count(1, 0);
      if (c.type === 'removed') { if (L[name].delete(c.doc.id)) { L.dirty = news = true; } return; }
      const x = c.doc.data();
      if (!x.srv) return;                                                    // still on its way to the server
      const ev = Object.assign({}, x, { id: c.doc.id, srv: x.srv.toMillis() }), old = L[name].get(ev.id);
      if (old && old.srv === ev.srv) return;
      if (old) L.dirty = true;
      L[name].set(ev.id, ev); news = true;
    });
    if (!s.metadata.fromCache || s.size) step(name);
    if (news) { settle(L); if (L.got.today && L.got.setup) listeners.forEach((fn) => fn()); }
  }, bad);
  const col = collection(db, 'events');
  L.off.push(events('setup', query(col, where('day', '==', 'setup'))), events('today', query(col, where('day', '==', day))),
    events('cards', query(col, where('card', '==', true))));                 // Spare ID cards from earlier days that are not back yet
  const one = (name, ref, take) => L.off.push(onSnapshot(ref, (s) => { if (!s.metadata.fromCache) count(1, 0); const first = !L.got[name]; take(s.exists() ? s.data() : {}); L.dirty = true; if (!s.metadata.fromCache || s.exists()) step(name); if (!first) listeners.forEach((fn) => fn()); }, bad));
  one('roster', doc(db, 'roster', 'test'), (d) => { L.roster = d.list || []; });
  one('settings', doc(db, 'settings', 'main'), (d) => { L.settings = d.mainIc ? { 'Main Incident Commander': d.mainIc } : {}; });
}
function settle(L) { L.waiting.forEach((w) => { if (w.ids.every((id) => L.today.has(id) || L.setup.has(id))) w.ok(); }); }

/** The engine, brought up to date. New events that come last are simply added; anything else works the whole day out again. */
function engine(L) {
  const all = [...L.setup.values(), ...[...L.cards.values()].filter((e) => e.day !== L.day), ...L.today.values()].sort(order), n = L.applied.length;
  if (L.dirty || all.length < n || L.applied.some((id, i) => all[i].id !== id)) { L.engine.reset(L.roster, L.settings); L.applied = []; L.dirty = false; }
  for (let i = L.applied.length; i < all.length; i++) { L.engine.apply(all[i]); L.applied.push(all[i].id); }
  return L.engine;
}
async function open() {
  if (!(await signedIn())) throw fail('Sign in again', 'SIGN_IN');
  if (live && live.day !== ymd(Date.now())) stop();                            // a new day
  if (!live) start();
  await within(live.ready, WAIT_MS);
  return live;
}
/** Sends new events together and waits until this page has them back from the server. */
async function send(L, list) {
  const fresh = list.filter((e) => !L.today.has(e.id) && !L.setup.has(e.id));
  const here = list.filter((e) => e.day === L.day || e.day === 'setup').map((e) => e.id);
  let w; const back = new Promise((ok, no) => { w = { ids: here, ok, no }; L.waiting.add(w); });
  back.catch(() => {});
  try {
    for (let i = 0; i < fresh.length; i += 400) {
      const b = writeBatch(db);
      fresh.slice(i, i + 400).forEach((e, k) => {
        const x = JSON.parse(JSON.stringify(Object.assign({}, e, { seq: i + k, by: auth.currentUser.email }))); delete x.id;   // plain values only
        b.set(doc(db, 'events', e.id), Object.assign(x, { srv: serverTimestamp() }));
      });
      try { await within(b.commit(), WAIT_MS); } catch (e) { throw fail(why(e), e.code === 'permission-denied' ? 'NOT_OFFICER' : ''); }
      count(0, Math.min(400, fresh.length - i));
    }
    settle(L);
    await within(back, WAIT_MS);
  } finally { L.waiting.delete(w); }
}
const SETUP = ['saveLayout', 'savePlace', 'removePlace', 'addBaseRole', 'removeBaseRole'];
const newId = () => 'OP-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
const goodId = (id) => String(id || '').replace(/[^A-Za-z0-9*@._-]/g, '-').slice(0, 120) || newId();

/** "Same as yesterday" needs the last earlier day's Active places: they travel with the event, so every page agrees. */
async function earlierDay(L) {
  const col = collection(db, 'events');
  const last = await within(getDocs(query(col, where('statusDay', '<', L.day), orderBy('statusDay', 'desc'), limit(1))), WAIT_MS); count(1, 0);
  if (last.empty) return null;
  const day = last.docs[0].data().statusDay, d = await dayEvents(day), e = createEngine();
  e.reset(L.roster, L.settings); [...L.setup.values(), ...d].filter((x) => x.day === day || x.srv <= Date.parse(day + 'T23:59:59+08:00')).sort(order).forEach((x) => e.apply(x));
  const s = e.statuses(Date.parse(day + 'T23:00:00+08:00'), day);
  return { day, codes: Object.keys(s).filter((c) => s[c].status === 'Active') };
}
/** One day's events, read once. */
export async function dayEvents(day) {
  const s = await within(getDocs(query(collection(db, 'events'), where('day', '==', day))), WAIT_MS); count(Math.max(1, s.size), 0);
  return s.docs.map((x) => Object.assign({}, x.data(), { id: x.id, srv: x.data().srv ? x.data().srv.toMillis() : Date.now() }));
}
async function opEvent(L, action, data, id, at, device) {
  const e = { id: goodId(id), kind: 'op', action, data: Object.assign({}, data), at: at ? new Date(at).toISOString() : new Date().toISOString(), device, day: SETUP.includes(action) ? 'setup' : L.day };
  delete e.data.device; delete e.data.opId;
  if (action === 'status' || action === 'sameAsYesterday') e.statusDay = L.day;
  if (action === 'sameAsYesterday') e.prev = await earlierDay(L);
  return e;
}
const answer = (r) => { if (!r) throw fail('No answer yet. Try again'); if (!r.ok) throw fail(r.error); return r; };
const DAY_OPS = ['deploy', 'callBack', 'callBackAll', 'moveAll', 'sameAsYesterday', 'assignBase', 'startRun', 'endRun', 'createTeam', 'removeTeam', 'standby', 'swap', 'status'];
/** Walk-ins are made-up people: only these fields are ever sent. No health details, birthday, address or emergency contact. */
const SAFE = ['Family Name', 'First Name', 'Middle Initial', 'Suffix', 'Nickname', 'Type', 'Category', 'Mobile', 'Under 18', 'Sex'];
const safe = (f) => { const o = {}; SAFE.forEach((k) => { if (f && f[k] !== undefined && f[k] !== null) o[k] = String(f[k]).slice(0, 80); }); return o; };

/** The same requests the scanner and the dashboard send to the real tracker, answered from Firebase. */
export async function handle(action, d) {
  const L = await open(), device = String(d.device || 'Phone').slice(0, 60), now = () => Date.now();
  const pass = () => ({ token: 'firebase', exp: Date.now() + 60 * 86400000 });
  switch (action) {
    case 'sync': { const p = engine(L).phone(now()); if (!p.roster.some((x) => x.type === 'Test Volunteer')) throw fail('No test volunteers yet. Open the Tester start page and press "Load from the tracker"'); return d.rev && d.rev === p.rev ? { same: true, rev: p.rev, session: pass() } : Object.assign(p, { session: pass() }); }
    case 'bootstrap': return Object.assign(engine(L).laptop(now()), { officer: auth.currentUser.email, session: pass() });
    case 'onDuty': return engine(L).today(now());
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
      if (items.length) { await within(b.commit(), WAIT_MS); count(0, items.length); }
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

// ---------- For the start page and the day check ----------
export async function liveDay() { const L = await open(); return { day: L.day, events: [...L.today.values()].sort(order), roster: L.roster, settings: L.settings, results: engine(L).results() }; }
/** Works out any day from its events. */
export async function dayReport(day) {
  const L = await open(), list = day === L.day ? [...L.today.values()] : await dayEvents(day), e = createEngine();
  e.reset(L.roster, L.settings);
  const end = Date.parse(day + 'T23:59:59+08:00');
  [...[...L.setup.values()].filter((x) => day === L.day || x.srv <= end || x.kind !== 'op'), ...list].sort(order).forEach((x) => e.apply(x));
  return { events: list, times: e.times(Date.now(), day), results: e.scanResults(Date.now(), day) };
}
export async function saveRoster(list) { await within(setDoc(doc(db, 'roster', 'test'), { list, at: serverTimestamp() }), WAIT_MS); count(0, 1); }
export async function saveMainIc(id) { await within(setDoc(doc(db, 'settings', 'main'), { mainIc: id }, { merge: true }), WAIT_MS); count(0, 1); }
/** Removes one day's test events (or the layouts and places, with day = 'setup'). */
export async function clearDay(day) {
  const s = await within(getDocs(query(collection(db, 'events'), where('day', '==', day))), WAIT_MS); count(Math.max(1, s.size), 0);
  for (let i = 0; i < s.docs.length; i += 400) { const b = writeBatch(db); s.docs.slice(i, i + 400).forEach((x) => b.delete(x.ref)); await within(b.commit(), WAIT_MS); }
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
