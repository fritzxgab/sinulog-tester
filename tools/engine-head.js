/** Makes one rules engine: a small copy of the tracker's tabs, kept in memory only, worked by the tracker's own rules. */
export function createEngine() {
const RealDate = globalThis.Date, ZONE = 8 * 3600000;             // the Philippines: always UTC+8
let CLOCK = 0;                                                     // the time an event happened, never this device's clock
class Date extends RealDate { constructor(...a) { if (a.length) super(...a); else super(CLOCK); } static now() { return CLOCK; } }
const Math = Object.create(globalThis.Math); Math.random = () => 0.5;   // every device must work out the same thing
const console = { warn() {}, log() {} };
const p2 = (n) => String(n).padStart(2, '0'), DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const Utilities = {
  formatDate(t, tz, f) {
    const d = new RealDate(t.getTime() + ZONE), h = d.getUTCHours();
    const T = { yyyy: d.getUTCFullYear(), yy: p2(d.getUTCFullYear() % 100), MMM: MN[d.getUTCMonth()], MM: p2(d.getUTCMonth() + 1), dd: p2(d.getUTCDate()), d: d.getUTCDate(),
      HH: p2(h), h: h % 12 || 12, mm: p2(d.getUTCMinutes()), ss: p2(d.getUTCSeconds()), EEE: DN[d.getUTCDay()], a: h < 12 ? 'AM' : 'PM', Z: '+0800' };
    return f.replace(/yyyy|yy|MMM|MM|dd|d|HH|h|mm|ss|EEE|a|Z/g, (k) => T[k]);
  },
  parseDate(s) { const m = s.match(/(\d+)-(\d+)-(\d+)(?: (\d+):(\d+)(?::(\d+))?)?/); return new Date(RealDate.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - ZONE); },
  DigestAlgorithm: { MD5: 1 }, base64Encode: (x) => x,
  computeDigest(a, s) { let x = 5381, y = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); x = (x * 33) ^ c; y = (y * 31) ^ c; } return (x >>> 0).toString(36) + (y >>> 0).toString(36) + s.length; }
};
const cellIn = (v, tab) => {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string') return v;
  if (tab !== '_State' && tab !== 'Settings' && /^\d{4}-\d\d-\d\d$/.test(v)) return Utilities.parseDate(v);
  return v[0] === "'" ? v.slice(1) : v;
};
const filled = (v) => v !== '' && v !== undefined;
class Tab {
  constructor(n) { this.n = n; this.g = []; this.lr = -1; this.lc = -1; }         // lr, lc: last row and column, remembered until cells are cleared
  getName() { return this.n; }
  getLastRow() { return this.lr >= 0 ? this.lr : (this.lr = this.lastRow()); }
  lastRow() { for (let i = this.g.length - 1; i >= 0; i--) if (this.g[i] && this.g[i].some(filled)) return i + 1; return 0; }
  getLastColumn() { return this.lc >= 0 ? this.lc : (this.lc = this.lastColumn()); }
  lastColumn() { let m = 0; this.g.forEach((r) => { if (r) for (let j = r.length - 1; j >= m; j--) if (filled(r[j])) { m = j + 1; break; } }); return m; }
  getMaxRows() { return 1e6; } getMaxColumns() { return 1e4; }
  getDataRange() { return this.getRange(1, 1, globalThis.Math.max(1, this.getLastRow()), globalThis.Math.max(1, this.getLastColumn())); }
  getRange(r, c, nr = 1, nc = 1) {
    const s = this, cell = (i, j) => { const v = (s.g[i] || [])[j]; return v === undefined ? '' : v; };
    const R = {
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const x = []; for (let j = 0; j < nc; j++) x.push(cell(r - 1 + i, c - 1 + j)); o.push(x); } return o; },
      getValue() { return cell(r - 1, c - 1); },
      setValues(v) { v.forEach((x, i) => { const row = s.g[r - 1 + i] = s.g[r - 1 + i] || []; x.forEach((y, j) => { while (row.length < c - 1 + j) row.push(''); row[c - 1 + j] = cellIn(y, s.n); }); }); v.forEach((x, i) => { if (s.g[r - 1 + i].some(filled)) { if (s.lr >= 0) s.lr = globalThis.Math.max(s.lr, r + i); } else s.lr = -1; }); if (s.lc >= 0 && c - 1 + nc > s.lc) s.lc = -1; return R; },
      setValue(v) { return R.setValues([[v]]); },
      clearContent() { s.lr = s.lc = -1; for (let i = 0; i < nr; i++) if (s.g[r - 1 + i]) for (let j = 0; j < nc; j++) if (s.g[r - 1 + i].length > c - 1 + j) s.g[r - 1 + i][c - 1 + j] = ''; return R; },
      setNumberFormat() { return R; }, insertCheckboxes() { return R; }
    };
    return R;
  }
}
const TABS = {}, PROPS = {};
const SpreadsheetApp = { flush() {}, getActive: () => ({ getSheetByName: (n) => TABS[n] || null, insertSheet: (n) => (TABS[n] = new Tab(n)) }) };
const freeLock = { tryLock: () => true, waitLock() {}, releaseLock() {} }, LockService = { getDocumentLock: () => freeLock, getScriptLock: () => freeLock };
const PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => (k in PROPS ? PROPS[k] : null), setProperty(k, v) { PROPS[k] = v; } }) };
const Session = { getScriptTimeZone: () => 'Asia/Manila' };
const LOADED = {}, loadTabs_ = () => false;                         // the tabs are already in memory
