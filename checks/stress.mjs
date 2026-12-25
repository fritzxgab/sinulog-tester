// Stress test: a whole pretend duty day, 2 PM to 11 PM, with Tester's real code running on every pretend phone and laptop.
// Run: node checks/stress.mjs <1|2|4> [label]     1 = a normal duty day (assumed), 2 = twice that, 4 = four times that.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
import { sim, useClock, runUntil, signal, make, RT } from './fake-firebase.mjs';
const X = +process.argv[2] || 1, LABEL = process.argv[3] || '', root = path.join(import.meta.dirname, '..');
const VOL = 200 * X, PHONES = 10 * X, LAPS = X === 1 ? 1 : 2, OPS = 150 * X, REOPEN = 8;
let seed = 11 + X; sim.rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const rnd = sim.rnd, between = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];
// every device gets its own copy of lib/bridge.js, joined to the pretend Firebase
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'tester-')); fs.writeFileSync(T + '/package.json', '{"type":"module"}'); fs.copyFileSync(root + '/lib/rules.js', T + '/rules.js'); fs.copyFileSync(root + '/lib/stats.js', T + '/stats.js'); fs.copyFileSync(root + '/lib/sample.js', T + '/sample.js');
fs.writeFileSync(T + '/stub.js', "export const g = globalThis.FAKE;\n");
const names = ['initializeFirestore', 'memoryLocalCache', 'connectFirestoreEmulator', 'collection', 'doc', 'query', 'where', 'orderBy', 'limit', 'onSnapshot', 'getDocsFromServer', 'getDocFromServer', 'setDoc', 'writeBatch', 'serverTimestamp', 'runTransaction', 'Timestamp', 'Bytes'];
globalThis.location = { hostname: 'stress', pathname: '/' }; Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const src = fs.readFileSync(root + '/lib/bridge.js', 'utf8').replace(/import \{[^}]*\}\s*from '\.\/fb\/[^']+';/g, '');
async function device(name) {
  const u = { uid: name, email: name + '@example.com' }; globalThis.FAKE = globalThis.FAKE || {}; globalThis.FAKE[name] = make(name);
  const head = `const { ${names.join(', ').replace('getDocsFromServer', 'getDocsFromServer: getDocs')} } = globalThis.FAKE['${name}']; const localStorage = { getItem: () => null, setItem() {} }; const initializeApp = () => ({}), getAuth = () => ({ currentUser: ${JSON.stringify(u)} }), onAuthStateChanged = (a, f) => f(${JSON.stringify(u)}), fbSignOut = async () => {}, connectAuthEmulator = () => {}, GoogleAuthProvider = class {};\n`;
  fs.writeFileSync(`${T}/b-${name}.js`, src.replace(/(\n)(?=export const VERSION)/, '\n' + head)); return import(pathToFileURL(`${T}/b-${name}.js`).href);
}
const DAY = '2027-01-17', at = (h) => Date.parse(DAY + 'T00:00:00+08:00') + h * 3600000;
delete globalThis.CompressionStream;                                  // the picture is saved unzipped here, to keep the pretend clock exact
useClock(at(13));
const people = Array.from({ length: VOL }, (_, i) => ({ id: '@TEST-' + (101 + i), name: 'Pretend' + String(i).padStart(4, '0') + ', Ana (TEST)', cat: 'Others', clear: 'Cleared', minor: false }));
const admin = await device('admin'); const s0 = admin.saveRoster(people); await runUntil(at(13) + 60000); await s0; sim.reads = sim.writes = 0; sim.by = {};
const devs = []; for (let i = 0; i < LAPS; i++) devs.push({ n: 'L' + i, lap: true }); for (let i = 0; i < PHONES; i++) devs.push({ n: 'P' + i });
const cpu = { lap: [], phone: [] }, open = { lap: [], phone: [] }, errs = {}, seen = {}, sent = {}, upT = [], openT = []; let late = 0;
const err = (e) => { errs[e.message] = (errs[e.message] || 0) + 1; };
for (const d of devs) {
  d.B = await device(d.n); if (!d.lap && d.B.setRole) d.B.setRole('phone'); d.q = []; d.rev = '';
  d.pull = async (first) => { if (d.off) return; if (d.busy) { d.again = true; return; } d.busy = true; const v0 = sim.now; const c0 = d.B.work ? d.B.work() : 0;
    try { const r = await d.B.handle(d.lap ? 'onDuty' : 'sync', { rev: d.rev }); if (d.B.work) (first ? open : cpu)[d.lap ? 'lap' : 'phone'].push(d.B.work() - c0);
      if (!r.same) { d.rev = r.rev; d.view = r.people; if (d.n === 'L0') r.people.forEach((p) => { if (!seen[p.id + 'In']) seen[p.id + 'In'] = sim.now; if (p.timeOut && !seen[p.id + 'Out']) seen[p.id + 'Out'] = sim.now; }); } }
    catch (e) { err(e); } finally { d.busy = false; if (d.again) { d.again = false; setTimeout(() => d.pull(), 50); } } };
  let tm; d.B.onChange(() => { clearTimeout(tm); tm = setTimeout(() => d.pull(), d.lap ? 120 : 250); });
  d.flush = async () => { if (d.off || d.sending || !d.q.length) return; d.sending = true; const go = d.q.slice(0, 300), t = sim.now; try { await d.B.handle('upload', { device: d.n, scans: go }); d.q = d.q.filter((x) => !go.includes(x)); upT.push(sim.now - t); d.pull(); } catch (e) { err(e); setTimeout(d.flush, 4000); } finally { d.sending = false; if (d.q.length && !d.off) setTimeout(d.flush, 200); } };
  setTimeout(() => d.pull(true), between(0, 40) * 60000); const every = () => { d.pull(); setTimeout(every, d.lap ? 15000 : 180000); }; setTimeout(every, 45 * 60000);
  if (!d.lap) for (let k = 0; k < REOPEN; k++) setTimeout(async () => { if (d.off || d.sending) return; const v = sim.now; try { await d.B.reopen(); openT.push(sim.now - v); } catch (e) { err(e); } d.pull(true); }, between(1.2, 9.8) * 3600000);
  if (!d.lap && +d.n.slice(1) % 3 === 0) { const a = pick([between(1.2, 1.6), between(8, 9)]) * 3600000; setTimeout(() => { d.off = true; signal(d.n, false); }, a); setTimeout(() => { d.off = false; signal(d.n, true); d.flush(); d.pull(); }, a + between(20, 80) * 60000); }
}
const truth = {}, all = new Set(); let k = 0;
const scan = (d, id, action, t, name, again) => { const s = { scanId: name || 'S-' + d.n + '-' + (++k), time: new Date(t).toISOString(), id, action }; all.add(s.scanId); setTimeout(() => { sent[id + action] = Math.min(sent[id + action] || Infinity, sim.now); d.q.push(s); if (d.off) late++; setTimeout(d.flush, 150); if (again) setTimeout(() => { d.q.push(s); d.flush(); }, 40000); }, t - sim.now); return s; };
people.forEach((p) => {
  const tin = rnd() < .6 ? at(between(14.2, 14.8)) : at(between(14.8, 16.5)), tout = at(between(21, 22.8)), d = pick(devs.filter((x) => !x.lap)), e = pick(devs.filter((x) => !x.lap));
  truth[p.id] = [tin, tout]; scan(d, p.id, 'In', tin, '', rnd() < .05); if (rnd() < .04) scan(e, p.id, 'In', tin + 20000); scan(e, p.id, 'Out', tout, '', rnd() < .05); if (rnd() < .04) scan(d, p.id, 'Out', tout + 20000);
});
const L = devs[0], codes = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']; let oks = 0;
const batch = (d, ops) => d.B.handle('batch', { device: d.n, ops }).then((r) => { oks += r.results.filter((x) => x.ok).length; }, err);
setTimeout(() => batch(L, codes.map((c) => ({ opId: 'st' + c, action: 'status', data: { code: c, status: 'Active' }, at: new Date().toISOString() }))), at(14) - sim.now);
for (let i = 0; i < OPS; i++) setTimeout(() => batch(devs[i % LAPS], [{ opId: 'op' + i, action: 'deploy', data: { id: pick(people).id, to: pick(codes), anyway: true }, at: new Date().toISOString() }]), at(between(16.6, 20.8)) - sim.now);
const r0 = RT.performance.now(); await runUntil(at(23.3)); const real = RT.performance.now() - r0;
const usage = [sim.reads, sim.writes], by = JSON.parse(JSON.stringify(sim.by));
const p = L.B.dayReport(DAY); await runUntil(at(23.4)); const rep = await p;
const good = Object.keys(truth).filter((id) => { const x = rep.times[id]; return x && x.tout && Math.abs(new Date(x.tin) - truth[id][0]) < 1000 && Math.abs(new Date(x.tout) - truth[id][1]) < 1000 && x.stints.length === 1; }).length;
const scans = rep.events.filter((e) => e.kind === 'scan'), online = Object.keys(sent).filter((x) => seen[x]).map((x) => (seen[x] - sent[x]) / 1000).sort((a, b) => a - b);
devs.forEach((d) => { d.pull(); }); await runUntil(at(23.45)); const behind = devs.filter((d) => !d.view || d.view.filter((x) => x.timeOut).length !== VOL).map((d) => d.n);
const q = (a, f) => { a = [...a].sort((x, y) => x - y); return a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(a.length * f))] * 100) / 100 : null; };
const out = { label: LABEL, level: X, volunteers: VOL, phones: PHONES, laptops: LAPS, records: rep.events.length, scansMade: all.size, scansLost: all.size - new Set(scans.map((e) => e.id)).size, countedTwice: scans.length - new Set(scans.map((e) => e.id)).size, hoursRight: good + ' of ' + VOL, madeWithNoSignal: late, devicesBehindAtEnd: behind.length,
  toLaptopSeconds: { usual: q(online, .5), nineOfTen: q(online, .9) }, savedSeconds: { usual: q(upT, .5) / 1000, slowest: q(upT, 1) / 1000 }, openSeconds: { usual: q(openT, .5) / 1000, slowest: q(openT, 1) / 1000 }, workMsPerUpdate: { laptop: q(cpu.lap, .5), phone: q(cpu.phone, .5), phoneSlowest: q(cpu.phone, 1) }, workMsToOpen: { phone: q(open.phone, .5), phoneSlowest: q(open.phone, 1) },
  reads: usage[0], writes: usage[1], readsShare: Math.round(usage[0] / 500) + '%', writesShare: Math.round(usage[1] / 200) + '%', readsPerPhone: Math.round(devs.filter((d) => !d.lap).reduce((a, d) => a + (by[d.n] || { r: 0 }).r, 0) / PHONES), readsPerLaptop: Math.round(devs.filter((d) => d.lap).reduce((a, d) => a + by[d.n].r, 0) / LAPS), actionsAccepted: oks, errors: errs, tookSeconds: Math.round(real / 1000) };
console.log(JSON.stringify(out, null, 1)); fs.rmSync(T, { recursive: true }); process.exit(out.scansLost || out.countedTwice || good !== VOL || behind.length ? 1 : 0);
