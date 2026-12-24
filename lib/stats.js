/*
 * stats.js: measures how the Tester apps perform. Only times, counts and the kind of device: never a name, an ID, an email or a scan.
 * Times are kept in small groups about 12% apart, so many devices can be added together. "Usual" = the middle one; "95%" = 95 of 100 were faster.
 */
const STEP = Math.log(1.25);
const slot = (ms) => ms < 1 ? 0 : Math.min(70, 1 + Math.floor(Math.log(ms) / STEP)), middle = (s) => s ? Math.exp((s - .5) * STEP) : .5;

/** What is measured, in the order shown. good = 95 of 100 should be faster than this (ms), Proposed targets. */
export const TASKS = {
  load: { name: 'Page appears', good: 3000, tells: 'From opening the page until it is loaded.' },
  open: { name: 'Gets the day’s data', good: 3000, tells: 'From connecting to Firebase until the day’s picture is ready.' },
  send: { name: 'Sends scans to Firebase', good: 2000, tells: 'From sending until Firebase says they are saved.' },
  trip: { name: 'Scan reaches the laptop', good: 3000, tells: 'From the phone sending a scan until the dashboard has it. Uses both devices’ clocks, so a wrong clock makes it wrong; the speed test does not have that problem.' },
  action: { name: 'Dashboard action', good: 3000, tells: 'Deploy, status, Standby Team and so on, from sending until the answer is back.' },
  held: { name: 'Scan waited on the phone', good: 0, tells: 'From the scan until the phone sent it. Long waits mean no signal, not a slow app.' },
  update: { name: 'Work per screen update', good: 100, tells: 'The device’s own work to figure out who is where. Grows with the number of scans.' },
  picture: { name: 'Work to save the shared picture', good: 500, tells: 'Done now and then by the laptop for all phones.' },
  hours: { name: 'Works out the hours', good: 5000, tells: 'Show hours on the start page, per day.' },
  freeze: { name: 'Screen froze', good: 400, tells: 'The screen could not react for more than a fifth of a second. Chrome and Edge only.' }
};
export const COUNTS = { scans: 'Scans sent', again: 'Scans sent again (counted once)', refused: 'Actions refused by the rules', full: 'Read the whole day (no shared picture)', quick: 'Started from the shared picture', rebuilt: 'Worked the day out again', lost: 'Times the internet was lost', lostMs: 'Time without internet', reads: 'Reads', writes: 'Writes', bigQueue: 'Most scans sent at once', records: 'Records in the day', kb: 'Size of the shared picture (KB)' };
const MOST = ['bigQueue', 'records', 'kb'];                                     // these keep the highest value; the others add up

export function createStats(empty) {
  let d = empty || { t: {}, c: {}, e: {} }, changed = false;
  return {
    data: () => d, load(x) { d = x; }, changed: () => changed, kept() { changed = false; },
    time(name, ms) { if (!(ms >= 0)) return; const x = d.t[name] = d.t[name] || { n: 0, max: 0, h: {} }; x.n++; x.max = Math.round(Math.max(x.max, ms) * 10) / 10; const s = slot(ms); x.h[s] = (x.h[s] || 0) + 1; changed = true; },
    add(name, n = 1) { d.c[name] = MOST.includes(name) ? Math.max(d.c[name] || 0, n) : (d.c[name] || 0) + n; changed = true; },
    error(text) { const k = String(text || 'Unknown').replace(/https?:\S+/g, '(address)').replace(/@[A-Z0-9][\w*-]+/g, '(ID)').replace(/[.#$/[\]]/g, ' ').slice(0, 90); if (d.e[k] || Object.keys(d.e).length < 20) d.e[k] = (d.e[k] || 0) + 1; changed = true; }
  };
}
/** Adds several devices' numbers together. */
export function together(list) {
  const o = { t: {}, c: {}, e: {} };
  list.forEach((d) => {
    Object.entries(d.t || {}).forEach(([k, x]) => { const y = o.t[k] = o.t[k] || { n: 0, max: 0, h: {} }; y.n += x.n; y.max = Math.max(y.max, x.max); Object.entries(x.h).forEach(([s, n]) => { y.h[s] = (y.h[s] || 0) + n; }); });
    Object.entries(d.c || {}).forEach(([k, n]) => { o.c[k] = MOST.includes(k) ? Math.max(o.c[k] || 0, n) : (o.c[k] || 0) + n; });
    Object.entries(d.e || {}).forEach(([k, n]) => { o.e[k] = (o.e[k] || 0) + n; });
  });
  return o;
}
/** The time that a share f of the tries were faster than. */
export function at(x, f) { let left = x.n * f; for (const s of Object.keys(x.h).map(Number).sort((a, b) => a - b)) { left -= x.h[s]; if (left <= 1e-9) return Math.min(x.max, middle(s)); } return x.max; }
/** One line per task: { name, n, usual, most, max, verdict }. */
export function summary(d) {
  return Object.entries(TASKS).filter(([k]) => d.t[k]).map(([k, t]) => { const x = d.t[k], most = at(x, .95);
    return { key: k, name: t.name, tells: t.tells, n: x.n, usual: at(x, .5), most, max: x.max, target: t.good, verdict: !t.good ? 'For information' : k === 'freeze' ? (most <= t.good ? 'Short' : 'Look into it') : x.n < 5 ? 'Too few yet' : most <= t.good ? 'Good' : most <= t.good * 2.5 ? 'Watch' : 'Slow' }; });
}
/** "Android phone, Chrome 143": enough to tell a slow phone from a fast one, nothing about the person. */
export function deviceKind() {
  const u = (typeof navigator !== 'undefined' && navigator.userAgent) || '', b = u.match(/(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/) || [];
  const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iPhone or iPad' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Other', name = { Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', FxiOS: 'Firefox', CriOS: 'Chrome', Version: 'Safari' }[b[1]] || b[1] || 'browser';
  return os + ', ' + name + ' ' + (b[2] || '') + (typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? ', ' + navigator.hardwareConcurrency + ' cores' : '');
}
