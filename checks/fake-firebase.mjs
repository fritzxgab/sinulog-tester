import { gzipSync } from 'zlib';
// A pretend Firebase kept in memory, on a pretend clock, for checks/stress.mjs. It bills reads and writes the way Firestore does:
// a listener or a question costs one read for each record it brings (at least one), and every save or delete costs one write.
export const RT = { performance: globalThis.performance, setTimeout: globalThis.setTimeout, setImmediate: globalThis.setImmediate, Date: globalThis.Date };
export const sim = { now: 0, timers: [], n: 0, docs: new Map(), subs: new Set(), reads: 0, writes: 0, bytes: 0, biggest: 0, minute: {}, clients: {}, rnd: Math.random, last: 0, by: {} };
const RealDate = Date;
export function useClock(t) {
  sim.now = t;
  globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(sim.now); } static now() { return sim.now; } };
  globalThis.setTimeout = (fn, ms = 0) => { const id = ++sim.n; const x = { t: sim.now + Math.max(0, ms), id, fn }; let i = sim.timers.length; while (i && (sim.timers[i - 1].t > x.t)) i--; sim.timers.splice(i, 0, x); return id; };
  globalThis.clearTimeout = (id) => { const i = sim.timers.findIndex((x) => x.id === id); if (i >= 0) sim.timers.splice(i, 1); };
}
const calm = () => new Promise((ok) => RT.setImmediate(ok));
export async function runUntil(t) { await calm(); while (sim.timers.length && sim.timers[0].t <= t) { const x = sim.timers.shift(); sim.now = Math.max(sim.now, x.t); x.fn(); await calm(); } sim.now = Math.max(sim.now, t); }
const lag = (usual) => usual * Math.exp((sim.rnd() + sim.rnd() + sim.rnd() - 1.5) * 1.5);           // mostly near the usual, sometimes 3 to 5 times slower
const cl = (dev) => sim.clients[dev] || (sim.clients[dev] = { off: false, wait: [] });
/** Runs fn after the network delay; with no signal it waits until the signal is back. */
const net = (dev, usual, fn) => { const c = cl(dev); const go = () => setTimeout(() => { if (c.off) c.wait.push(go); else fn(); }, lag(usual)); if (c.off) c.wait.push(go); else go(); };
export function signal(dev, on) { const c = cl(dev); c.off = !on; if (on) { const w = c.wait; c.wait = []; w.forEach((f) => f()); } }
const out = (d) => { sim.bytes += sizeOf(d); };
const bill = (dev, r, w) => { sim.reads += r; sim.writes += w; const m = Math.floor(sim.now / 60000); (sim.minute[m] = sim.minute[m] || [0, 0]); sim.minute[m][0] += r; sim.minute[m][1] += w; const b = sim.by[dev] = sim.by[dev] || { r: 0, w: 0 }; b.r += r; b.w += w; };

export class Timestamp { constructor(ms) { this.ms = ms; } toMillis() { return this.ms; } static fromMillis(ms) { return new Timestamp(ms); } }
const NOW = { stamp: true };
const plain = (v) => v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && v !== NOW;
const deep = (a, b) => { const o = Object.assign({}, a); Object.keys(b).forEach((k) => { o[k] = plain(b[k]) && plain(a[k]) ? deep(a[k], b[k]) : b[k]; }); return o; };      // merge: true joins maps, as Firestore does
// The bytes each record takes on the way out. The shared picture is zipped in the real app, so it is measured zipped.
const sizes = new WeakMap(); export const sizeOf = (d) => { if (!d) return 60; if (!sizes.has(d)) sizes.set(d, 60 + (d.text ? gzipSync(d.text).length : JSON.stringify(d).length)); return sizes.get(d); };
const val = (v) => v instanceof Timestamp ? v.ms : v;
const db = (dev) => ({ dev });
export const make = (dev) => {
  const D = db(dev);
  const col = (d, name) => ({ col: name, w: [], dev }), doc = (d, name, id) => (d.col ? { path: d.col + '/' + name, id: name, dev } : { path: name + '/' + id, id, dev });          // from the database, or from a collection
  const query = (c, ...x) => { const q = { col: c.col, w: c.w.slice(), dev, o: c.o, l: c.l }; x.forEach((y) => { if (y.k === 'w') q.w.push(y); if (y.k === 'o') q.o = y; if (y.k === 'l') q.l = y.n; }); return q; };
  const hit = (q, p, d) => p.startsWith(q.col + '/') && q.w.every(({ f, op, v }) => { const a = val(d[f]), b = val(v); return a !== undefined && (op === 'array-contains-any' ? Array.isArray(a) && a.some((y) => v.includes(y)) : op === '==' ? a === b : op === '<' ? a < b : op === '>' ? a > b : a >= b); });
  const find = (q) => { let r = [...sim.docs].filter(([p, d]) => hit(q, p, d)); if (q.o) r.sort((a, b) => (val(a[1][q.o.f]) < val(b[1][q.o.f]) ? -1 : 1) * (q.o.d === 'desc' ? -1 : 1)); if (q.l) r = r.slice(0, q.l); return r; };
  const D1 = (p, d) => ({ id: p.split('/')[1], ref: { path: p, id: p.split('/')[1], dev }, data: () => d, exists: () => !!d, metadata: { hasPendingWrites: false, fromCache: false } });
  const changed = (paths) => sim.subs.forEach((s) => {
    const ch = []; paths.forEach((p) => { const d = sim.docs.get(p); if (s.ref) { if (s.ref === p) ch.push([p, d, 'modified']); return; } const was = s.has.has(p), is = d && hit(s.q, p, d); if (is) { s.has.add(p); ch.push([p, d, was ? 'modified' : 'added']); } else if (was) { s.has.delete(p); ch.push([p, d || {}, 'removed']); } });
    if (ch.length) s.push(ch);
  });
  const commit = (ops) => new Promise((ok) => net(dev, 300, () => {
    sim.last = Math.max(sim.last + 1, sim.now); const t = new Timestamp(sim.last), paths = [];
    ops.forEach(([kind, ref, data, merge]) => { paths.push(ref.path); if (kind === 'delete') sim.docs.delete(ref.path); else { const x = merge ? deep(sim.docs.get(ref.path) || {}, data) : Object.assign({}, data); Object.keys(x).forEach((k) => { if (x[k] === NOW) x[k] = t; }); sim.docs.set(ref.path, x); sim.biggest = Math.max(sim.biggest, sizeOf(x)); } });
    if (process.env.BIG) ops.forEach((o) => { const z = JSON.stringify(o[2] || '').length; if (z > 900000) console.log('Record too big', z); });
    bill(dev, 0, ops.length); changed(paths); setTimeout(ok, lag(60));
  }));
  return {
    initializeFirestore: () => D, memoryLocalCache: () => ({}), connectFirestoreEmulator() {}, collection: col, doc, query, Timestamp, serverTimestamp: () => NOW,
    where: (f, op, v) => ({ k: 'w', f, op, v }), orderBy: (f, d) => ({ k: 'o', f, d }), limit: (n) => ({ k: 'l', n }),
    onSnapshot(q, a, b) { const cb = typeof a === 'function' ? a : b; const s = { q, ref: q.path, has: new Set(), on: true, dev };
      const line = []; const send = (ch, first) => { const x = { ch, first, here: false }; line.push(x); net(dev, 120, () => { x.here = true; while (line.length && line[0].here) { const y = line.shift(); give(y.ch, y.first); } }); };      // news never overtakes older news, as Firestore promises
      const give = (ch, first) => { if (!s.on) return; if (s.ref) { bill(dev, 1, 0); out(ch[0] ? ch[0][1] : sim.docs.get(s.ref)); cb(D1(s.ref, ch[0] ? ch[0][1] : sim.docs.get(s.ref))); return; }
        ch.forEach((c) => out(c[1])); bill(dev, Math.max(first ? 1 : 0, ch.filter((c) => c[2] !== 'removed').length), 0); cb({ size: s.has.size, metadata: { fromCache: false }, docChanges: () => ch.map(([p, d, type]) => ({ type, doc: D1(p, d) })), docs: [] }); };
      s.push = (ch) => send(ch, false);
      net(dev, 120, () => { if (!s.on) return; sim.subs.add(s); if (s.ref) send([], true); else { const r = find(q); r.forEach(([p]) => s.has.add(p)); send(r.map(([p, d]) => [p, d, 'added']), true); } });
      return () => { s.on = false; sim.subs.delete(s); }; },
    getDocsFromServer: (q) => new Promise((ok, no) => { let over = false; setTimeout(() => { if (cl(dev).off) { over = true; no(Object.assign(new Error('No connection'), { code: 'unavailable' })); } }, 10000); net(dev, 250, () => { if (over) return; const r = find(q); bill(dev, Math.max(1, r.length), 0); r.forEach((x) => out(x[1])); ok({ size: r.length, empty: !r.length, docs: r.map(([p, d]) => D1(p, d)) }); }); }),
    getDocFromServer: (ref) => new Promise((ok) => net(dev, 250, () => { bill(dev, 1, 0); ok(D1(ref.path, sim.docs.get(ref.path))); })),
    setDoc: (ref, data, o) => commit([['set', ref, data, o && o.merge]]),
    writeBatch: () => { const ops = []; return { set: (r, d, o) => ops.push(['set', r, d, o && o.merge]), delete: (r) => ops.push(['delete', r]), commit: () => commit(ops) }; },
    runTransaction: async (d, fn) => { let r; await new Promise((ok, no) => net(dev, 300, async () => { const ops = []; try { r = await fn({ get: async (ref) => { bill(dev, 1, 0); return D1(ref.path, sim.docs.get(ref.path)); }, set: (ref, x) => ops.push(['set', ref, x]) }); if (ops.length) { sim.last = Math.max(sim.last + 1, sim.now); const t = new Timestamp(sim.last); ops.forEach(([, ref, x]) => { Object.keys(x).forEach((k) => { if (x[k] === NOW) x[k] = t; }); sim.docs.set(ref.path, x); }); bill(dev, 0, ops.length); changed(ops.map((o) => o[1].path)); } ok(); } catch (e) { no(e); } })); return r; },
    Bytes: { fromUint8Array: (u) => ({ toUint8Array: () => u }) }
  };
};
