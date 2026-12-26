// Made by tools/build.js from the tracker's own rules (back end 0.23). Don't edit by hand.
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
const RELEASE = {
  version: '0.23',
  files: { 'Config.gs': '0.23', 'Menu.gs': '0.23', 'Source.gs': '0.18', 'Roster.gs': '0.23',
           'Scans.gs': '0.18', 'Style.gs': '0.23', 'Helpers.gs': '0.18', 'Deploy.gs': '0.18', 'Api.gs': '0.23',
           'Walkins.gs': '0.17', 'Base.gs': '0.17', 'NewYear.gs': '0.21', 'Manage.gs': '0.23', 'Summary.gs': '0.23' }
};
const S = {
  SETTINGS: 'Settings',
  SUMMARY: 'Summary',
  OLD_SUMMARY: 'Source Check',
  CORR: 'Corrections',
  CLEAN: 'Clean Roster',
  CHECK: 'Check List',
  OFFICERS: 'Officers',
  STATIONS: 'Stations',
  STATUS: 'Station Status',
  DEPLOY: 'Deployments',
  TEAMS: 'Standby Teams',
  ONDUTY: 'On Duty Now',
  BOARD: 'Station Board',
  LAYOUTS: 'Layouts',
  MARKUPS: 'Markups',
  NOTES: 'Notifications',
  BASEROLES: 'Base Roles',
  RUNS: 'Runner Runs',
  WAIVERS: 'Waivers',
  DOCTORS: 'Doctors',
  IDS: 'IDs',
  DUTY_DAYS: 'Duty Days',
  SCANS: 'Scan Log',
  MATRIX: 'Duty Matrix',
  RUNLOG: 'Run Log',
  MANAGELOG: 'Manage Log',
  WALKINS: 'Walk-ins',
  LINKS: 'Spare ID Links',
  CHANGES: 'Walk-in Changes',
  SPARE_MATRIX: 'Spare ID Matrix',
  VIEWS: 'Sensitive Views',
  VSUM: 'Volunteers Summary',
  DSUM: 'Doctors Summary',
  WCHECK: 'Walk-in Check',
  TESTVOL: 'Test Volunteers',
  STATE: '_State',
  LASTGOOD: '_Last Good'
};
const CATEGORIES = ['Doctor', 'Registered Nurse', 'Nursing Graduate (Unlicensed)', 'Student Nurse', 'Allied Health', 'Others'];
const HEADERS = {
  Settings: ['Setting', 'Value', 'Notes'],
  Corrections: ['Email', 'Field', 'Correct Value', 'Fixed By', 'Date', 'Note', 'Result'],
  Officers: ['Email', 'Name', 'Active', 'Can Approve Waivers', 'Role', 'Can Manage'],
  'Manage Log': ['Change ID', 'When', 'Who', 'What', 'Item', 'Field', 'Old Value', 'New Value', 'Device', 'Undone By', 'Undone At'],
  Stations: ['Code', 'Name', 'Short Label', 'Type', 'Roles', 'Max Volunteers', 'Chair Capacity', 'Bed Capacity', 'Active', 'Min Team Size', 'Description'],
  'Station Status': ['Date', 'Code', 'Status', 'Organization', 'Personnel', 'Until', 'Chairs Used', 'Beds Used', 'Updated By', 'Updated At',
                     'Chair Capacity', 'Bed Capacity', 'Capacity Changed At'],
  Deployments: ['When', 'Date', 'Volunteer ID', 'Name', 'Action', 'Place', 'Role', 'Team', 'From', 'Kind', 'Batch', 'Officer', 'Device', 'Op ID', 'Received'],
  'Standby Teams': ['Team ID', 'For', 'Created By', 'Created At', 'Removed At'],
  'On Duty Now': ['Volunteer ID', 'Name', 'Category', 'Clearance', 'Time In', 'State', 'Place', 'Role', 'Standby Team', 'Since', 'Notes'],
  'Station Board': ['Code', 'Name', 'Type', 'Status', 'Team Leader', 'Assistant Team Leader', 'Members', 'Deployed', 'Max Volunteers',
                    'Standby Teams', 'On Standby', 'Chairs Used / Capacity', 'Beds Used / Capacity', 'Occupied By', 'Alerts'],
  Layouts: ['Layout', 'Code', 'X', 'Y', 'Map Version', 'Saved By', 'Saved At', 'Level', 'Chairs', 'Beds'],
  Notifications: ['Note ID', 'Day', 'When', 'Notification', 'Acknowledged At', 'Acknowledged By', 'Device', 'Received'],
  Markups: ['Layout', 'Part', 'Data', 'Saved By', 'Saved At'],
  'Base Roles': ['Code', 'Name', 'Kind', 'Minimum', 'Active'],
  'Runner Runs': ['Run ID', 'Runner', 'Members', 'Purpose', 'Out At', 'Back At', 'Officer', 'Device', 'Back Recorded By'],
  Waivers: ['Volunteer', 'Email', 'Reason', 'Other Reason', 'Approved By', 'Date', 'Withdrawn', 'Result'],
  IDs: ['ID', 'Name', 'Email', 'Category', 'Type', 'Issued', 'Linked To', 'QR Code', 'Card Status'],
  'Duty Days': ['Date', 'Name', 'Shift', 'Active'],
  'Run Log': ['When', 'What', 'How', 'Seconds', 'Result'],
  'Scan Log': ['Scan ID', 'Scan Time', 'Volunteer ID', 'Officer', 'Device', 'Source', 'Received', 'Result', 'Duty Day', 'Action', 'Note'],
  'Walk-ins': ['Person ID', 'Display Name', 'Family Name', 'First Name', 'Middle Initial', 'Suffix', 'Nickname', 'Type', 'Category',
               'Mobile', 'Under 18', 'Date of Birth', 'Professional Title', 'Occupation', 'Program', 'School', 'Address', 'City',
               'Barangay', 'Emergency Name', 'Emergency Relationship', 'Emergency Phone', 'Chronic Conditions',
               'Physical Disabilities', 'Allergies', 'Medication', 'Consent Year', 'Consent At', 'Consent Witness',
               'Notice Version', 'Added By', 'Added At', 'Device', 'Updated By', 'Updated At', 'Merged Into', 'Notes', 'Sex'],
  'Spare ID Links': ['Link ID', 'Spare ID', 'Holder ID', 'Holder Name', 'Start', 'Linked By', 'Device', 'Received'],
  'Sensitive Views': ['View ID', 'When', 'Officer', 'Person ID', 'Name', 'Device', 'Received'],
  'Walk-in Changes': ['Change ID', 'When', 'Person ID', 'Name', 'Field', 'Old Value', 'New Value', 'Officer', 'Device'],
  'Volunteers Summary': ['ID', 'Name', 'Name on Certificate', 'Registration', 'Category', 'Days on Duty', 'Hours on Duty',
                         'Dates Served', 'Auto Time Outs', 'Certificate Level'],
  'Doctors Summary': ['ID', 'Name', 'Name on Certificate', 'Registration', 'Category', 'Days on Duty', 'Hours on Duty',
                      'Dates Served', 'Auto Time Outs', 'Certificate Level'],
  'Walk-in Check': ['What to Check', 'Person ID', 'Name', 'Mobile', 'Other Person ID', 'Other Mobile']
};
const PIN_LEVELS = ['Ground', 'Under', 'Upper'];
const SCAN_RULES = { repeatMinutes: 5, midShiftMinutes: 30 };
function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Missing tab "' + name + '". Run Tracker > Set up tabs.');
  return sh;
}
function ensureHeaders_(sh, headers) {
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const current = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = headers.filter(function (h) { return current.indexOf(h) === -1; });
  if (!missing.length) return;
  const start = current.every(function (h) { return h === ''; }) ? 1 : sh.getLastColumn() + 1;
  ensureSize_(sh, 1, start + missing.length - 1);
  sh.getRange(1, start, 1, missing.length).setValues([missing]);
  forget_(sh);
}
function ensureSize_(sh, rows, cols) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
}
function hash_(v) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(v)));
}
function lastDataRow_(sh, col) {
  const n = sh.getLastRow();
  if (n < 2) return 1;
  const vals = sh.getRange(1, col, n, 1).getValues();
  for (let i = vals.length - 1; i > 0; i--) if (String(vals[i][0]).trim() !== '') return i + 1;
  return 1;
}
function headerMap_(sh) {
  const map = {}, got = BULK_[sh.getName()];
  (got ? got.head : sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0])
    .forEach(function (h, i) { if (h) map[String(h)] = i + 1; });
  return map;
}
function rows_(sh) {
  const name = sh.getName();
  if (ROWS_CACHE_[name]) return ROWS_CACHE_[name];
  const got = BULK_[name];
  if (got) return got.rows || (got.rows = toObjects_(got.head, got.data));
  if (sh.getLastRow() < 2) return [];
  const data = sh.getDataRange().getValues();
  const out = toObjects_(data[0], data.slice(1));
  if (name === S.CLEAN) ROWS_CACHE_[name] = out;
  return out;
}
const ROWS_CACHE_ = {};
let DAY_FRESH_ = false;
const BULK_ = {};
function dayTabs_() { return [S.SCANS, S.LINKS, S.IDS, S.TEAMS, S.DEPLOY, S.STATIONS, S.STATUS, S.LAYOUTS, S.BASEROLES, S.RUNS, S.TESTVOL, S.STATE]; }
function forget_(sh) { delete BULK_[sh.getName()]; }
const DAY_OF_ = {};
function dayOf_(t, tz) {
  const k = Math.floor(t.getTime() / 900000) + tz;
  return DAY_OF_[k] || (DAY_OF_[k] = Utilities.formatDate(t, tz, 'yyyy-MM-dd'));
}
function unlock_(lock) {
  try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
}
function toObjects_(headers, rows) {
  return rows.map(function (r) {
    const o = {};
    headers.forEach(function (k, i) { if (k) o[k] = r[i]; });
    return o;
  });
}
function findRow_(sh, col, value) {
  if (sh.getLastRow() < 1) return 0;
  const vals = sh.getRange(1, col, sh.getLastRow(), 1).getValues();
  const want = String(value).trim().toUpperCase();
  for (let i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim().toUpperCase() === want) return i + 1;
  }
  return 0;
}
let SETTINGS_CACHE_ = null;
function getSettingRaw_(key) {
  if (!SETTINGS_CACHE_) {
    const all = {};
    rows_(sheet_(S.SETTINGS)).forEach(function (r) { if (r['Setting'] !== '' && !(r['Setting'] in all)) all[r['Setting']] = r['Value']; });
    SETTINGS_CACHE_ = all;
  }
  return key in SETTINGS_CACHE_ ? SETTINGS_CACHE_[key] : '';
}
function getSetting_(key) {
  return String(getSettingRaw_(key) || '').trim();
}
function lc_(s) {
  return String(s || '').trim().toLowerCase();
}
function toDate_(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{1,4})$/);
  if (m) { const d = new Date(2000, +m[1] - 1, +m[2]); d.setFullYear(+m[3]); return d; }
  return null;
}
let TZ_CACHE_ = null;
function fmtDate_(d) {
  if (!(d instanceof Date)) d = new Date(d);
  if (isNaN(d)) return '';
  const tz = TZ_CACHE_ || (TZ_CACHE_ = getSetting_('Time Zone') || Session.getScriptTimeZone());
  return Utilities.formatDate(d, tz, 'yyyy-MM-dd');
}
let STATE_CACHE_ = null;
function resetStateCache_() { STATE_CACHE_ = null; }
function stateKey_(key) { return String(key).trim().toUpperCase(); }
function stateAll_() {
  if (STATE_CACHE_) return STATE_CACHE_;
  STATE_CACHE_ = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.STATE);
  if (sh && sh.getLastRow() > 0) sh.getRange(1, 1, sh.getLastRow(), 2).getValues().forEach(function (r, i) {
    const k = stateKey_(r[0]);
    if (k && !STATE_CACHE_[k]) STATE_CACHE_[k] = [i + 1, String(r[1])];
  });
  return STATE_CACHE_;
}
function getState_(key) {
  const hit = stateAll_()[stateKey_(key)];
  return hit ? hit[1] : '';
}
function setState_(key, value) {
  const ss = SpreadsheetApp.getActive();
  const k = stateKey_(key), text = String(value === null || value === undefined ? '' : value);
  let hit = stateAll_()[k];
  if (hit && hit[1] === text) return;
  const sh = ss.getSheetByName(S.STATE) || ss.insertSheet(S.STATE).hideSheet();
  if (!hit) { resetStateCache_(); hit = stateAll_()[k]; }
  const row = hit ? hit[0] : sh.getLastRow() + 1;
  sh.getRange(row, 1, 1, 2).setNumberFormat('@').setValues([[key, text]]);
  STATE_CACHE_[k] = [row, text];
}
const SCAN_ACTIONS = ['In', 'Out', 'Back', 'Undo Out', 'Return'];
function scanAction_(a) { return SCAN_ACTIONS.indexOf(a) !== -1 ? a : ''; }
function hoursOn_(x) { return (x.ms || 0) / 3600000; }
function recordScans_(scans) {
  const sh = sheet_(S.SCANS);
  const lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try {
    let map = headerMap_(sh);
    if (!map['Note']) { ensureHeaders_(sh, HEADERS['Scan Log']); map = headerMap_(sh); }
    const known = {};
    if (sh.getLastRow() > 1) {
      sh.getRange(2, map['Scan ID'], sh.getLastRow() - 1, 1).getValues()
        .forEach(function (r) { known[String(r[0])] = true; });
    }
    const width = sh.getLastColumn();
    const now = new Date();
    const out = [];
    let skipped = 0;
    scans.forEach(function (s) {
      const id = String(s.scanId || '');
      if (!id || known[id]) { skipped++; return; }
      known[id] = true;
      const row = new Array(width).fill('');
      row[map['Scan ID'] - 1] = id;
      row[map['Scan Time'] - 1] = new Date(s.time);
      row[map['Volunteer ID'] - 1] = String(s.id || '').trim().toUpperCase();
      row[map['Officer'] - 1] = s.officer || '';
      row[map['Device'] - 1] = s.device || '';
      row[map['Source'] - 1] = s.source || 'Phone';
      row[map['Received'] - 1] = now;
      if (map['Action']) row[map['Action'] - 1] = scanAction_(s.action);
      if (map['Note']) row[map['Note'] - 1] = String(s.note || '').replace(/\s+/g, ' ').trim().slice(0, 200).replace(/^[=+]/, "'$&");
      out.push(row);
    });
    if (out.length) {
      const start = sh.getLastRow() + 1;
      ensureSize_(sh, start + out.length - 1, width);
      sh.getRange(start, 1, out.length, width).setValues(out);
      SCANS_CACHE_ = null;
      forget_(sh);
    }
    return { added: out.length, skipped: skipped };
  } finally {
    unlock_(lock);
  }
}
let SCANS_CACHE_ = null;
function scanLog_() {
  if (SCANS_CACHE_) return SCANS_CACHE_;
  const sh = sheet_(S.SCANS), got = BULK_[S.SCANS];
  if (got) return (SCANS_CACHE_ = { map: headerMap_(sh), data: got.data });
  const n = sh.getLastRow() - 1;
  SCANS_CACHE_ = { map: headerMap_(sh), data: n > 0 ? sh.getRange(2, 1, n, sh.getLastColumn()).getValues() : [] };
  return SCANS_CACHE_;
}
function timeLine_(list, ymd, tz, now) {
  const repeatMs = SCAN_RULES.repeatMinutes * 60000;
  const midMs = SCAN_RULES.midShiftMinutes * 60000;
  const res = {}, stints = [];
  const REPEAT = 'Repeat within ' + SCAN_RULES.repeatMinutes + ' min';
  let cur = null, last = null, re = false;
  const open = function (s, text) {
    cur = { tin: s.t, tout: null, from: s.t, card: s.card || '', back: stints.length > 0 };
    stints.push(cur); last = s; res[s.i] = text;
  };
  list.slice().sort(function (a, b) { return a.t - b.t || a.i - b.i; }).forEach(function (s) {
    const a = s.action || '';
    if (a === 'Return') { res[s.i] = 'Card returned'; return; }
    if (!cur) {
      if (a === 'Out') { res[s.i] = s.card ? 'Card returned' : 'Time out not used: no time in on record'; return; }
      open(s, 'Time In');
      return;
    }
    const soon = s.t - last.t < repeatMs;
    if (cur.tout === null) {
      if (a === 'Out') { cur.tout = s.t; cur.outI = s.i; last = s; res[s.i] = 'Time Out'; return; }
      if (a) { res[s.i] = 'Already on duty: counted once'; return; }
      if (soon) {
        if (cur.back || cur.from !== cur.tin) { res[s.i] = REPEAT + ' (counted once)'; return; }
        res[last.i] = REPEAT + ' (later scan kept)';
        cur.tin = cur.from = s.t; cur.card = s.card || ''; last = s; res[s.i] = 'Time In';
        return;
      }
      if (s.t - cur.from < midMs) { res[s.i] = 'Ignored: within ' + SCAN_RULES.midShiftMinutes + ' min of time in'; return; }
      cur.tout = s.t; cur.outI = s.i; last = s; res[s.i] = 'Time Out';
      return;
    }
    if (a === 'Back') { re = true; open(s, 'Back on duty'); return; }
    if (a === 'In') {
      if (soon) { res[s.i] = REPEAT + ' of the time out (counted once)'; return; }
      re = true; open(s, 'Back on duty (scanned in after a time out)');
      return;
    }
    if (a === 'Undo Out') {
      res[cur.outI] = 'Time out undone (by mistake)';
      cur.tout = null; cur.from = s.t; last = s; re = true; res[s.i] = 'Back on duty (time out undone)';
      return;
    }
    if (!a && soon) { res[last.i] = REPEAT + ' (later scan kept)'; cur.tout = s.t; cur.outI = s.i; last = s; res[s.i] = 'Time Out'; return; }
    res[s.i] = a ? 'Already timed out: first time out kept' : 'Ignored: already timed out';
  });
  const endOfDay = Utilities.parseDate(ymd + ' 23:59:00', tz, 'yyyy-MM-dd HH:mm:ss');
  const over = !!cur && cur.tout === null && now > endOfDay;
  const auto = over && !cur.card;
  const cardOut = over && !!cur.card;
  if (auto) cur.tout = endOfDay;
  return { tin: cur ? stints[0].tin : null, tout: cur ? cur.tout : null, start: cur ? cur.tin : null, from: cur ? cur.from : null, re: re,
           stints: stints.map(function (x) { return { tin: x.tin, tout: x.tout }; }),
           ms: stints.reduce(function (m, x) { return m + (x.tout ? Math.max(0, x.tout - x.tin) : 0); }, 0),
           auto: auto, cardOut: cardOut, res: res };
}
function timesForDay_(ymd, tz) {
  const out = {};
  const log = scanLog_(), map = log.map, data = log.data;
  if (!data.length) return out;
  const seen = {}, groups = {};
  data.forEach(function (r, i) {
    const t = r[map['Scan Time'] - 1];
    const scanned = String(r[map['Volunteer ID'] - 1] || '').trim().toUpperCase();
    const sid = String(r[map['Scan ID'] - 1] || '');
    if (!scanned || !(t instanceof Date) || (sid && seen[sid])) return;
    seen[sid] = true;
    if (dayOf_(t, tz) !== ymd) return;
    const vid = holderOf_(scanned, t);
    (groups[vid] = groups[vid] || []).push({ i: i, t: t, card: isSpare_(scanned) ? scanned : '', action: map['Action'] ? String(r[map['Action'] - 1] || '') : '' });
  });
  const now = new Date();
  Object.keys(groups).forEach(function (vid) { out[vid] = timeLine_(groups[vid], ymd, tz, now); });
  return out;
}
const STATE = { BASE: 'At Base (Deployable)', DEPLOYED: 'Deployed', STANDBY: 'On Standby', OUT: 'Timed Out' };
const ROLE = { TL: 'Team Leader', ATL: 'Assistant Team Leader', MEMBER: 'Member', SUPPORT: 'Support' };
const STATUS = { ACTIVE: 'Active', OCCUPIED: 'Occupied', INACTIVE: 'Inactive' };
const TEST_DEVICE = 'TEST';
const NO_VOLUNTEERS = 'No volunteers yet';
const NO_TL = 'No Team Leader yet';
const PULLOUT_REMINDERS = [30, 20, 10, 5];
const BUDDY_MIN = 2, BUDDY_MAX = 3;
const MARKUP_PART = 45000;
const BATCH_KINDS = ['deploy', 'callBack', 'callBackAll', 'moveAll', 'createTeam', 'removeTeam', 'standby', 'swap', 'status', 'markCard',
  'assignBase', 'startRun', 'endRun'];
let BATCH_ = null;
function actionTime_() {
  const now = new Date();
  if (!BATCH_ || !BATCH_.at) return now;
  const t = new Date(BATCH_.at);
  if (isNaN(t) || t - now > 5 * 60000 || now - t > 36 * 3600000) return now;
  return t;
}
function applyRows_(st, rows, when) {
  rows.forEach(function (x) {
    const p = x[0], act = x[1];
    if (act === 'Team Role') { p.team = x[4]; p.teamRole = x[3] || ROLE.MEMBER; return; }
    if (act === 'Deploy' || act === 'Move' || act === 'Swap In') {
      p.state = STATE.DEPLOYED; p.place = String(x[2]).toUpperCase(); p.role = x[3] || ROLE.MEMBER; p.team = ''; p.teamRole = '';
    } else if (act === 'Standby') {
      p.state = STATE.STANDBY; p.place = String(x[2]).toUpperCase(); p.role = x[3] || ROLE.MEMBER; p.team = x[4]; p.teamRole = '';
    } else if (act === 'Call Back' || act === 'Swap Out' || act === 'Team Removed') {
      p.state = STATE.BASE; p.place = ''; p.role = ''; p.team = ''; p.teamRole = '';
    }
    p.since = when;
  });
}
function reletter_(st, code) {
  const list = (st.byPlace[code] || []).filter(function (t) { return !t.removed; });
  list.forEach(function (t, i) { t.letter = String.fromCharCode(65 + i); t.label = 'Standby ' + t.letter + ' for ' + code; });
  if (list.length) st.byPlace[code] = list; else delete st.byPlace[code];
}
let MIG011_ = false;
function migrateV011_() {
  if (MIG011_) return;
  if (getState_('Renamed v0.11') === 'yes') { MIG011_ = true; return; }
  const ss = SpreadsheetApp.getActive();
  const st = ss.getSheetByName(S.STATIONS);
  if (st && st.getLastRow() > 1) {
    const m = headerMap_(st);
    const rng = st.getRange(2, 1, st.getLastRow() - 1, st.getLastColumn());
    const v = rng.getValues();
    let changed = false;
    v.forEach(function (r) {
      if (!m['Code'] || String(r[m['Code'] - 1]).trim().toUpperCase() !== 'CI') return;
      r[m['Code'] - 1] = 'CA';
      if (m['Name'] && /^center isle$/i.test(String(r[m['Name'] - 1]).trim())) r[m['Name'] - 1] = 'Center Aisle';
      if (m['Short Label'] && String(r[m['Short Label'] - 1]).trim().toUpperCase() === 'CI') r[m['Short Label'] - 1] = 'CA';
      changed = true;
    });
    if (changed) rng.setValues(v);
  }
  [[S.STATUS, ['Code']], [S.DEPLOY, ['Place', 'From']], [S.TEAMS, ['For']], [S.LAYOUTS, ['Code']]].forEach(function (x) {
    const sh = ss.getSheetByName(x[0]);
    if (!sh || sh.getLastRow() < 2) return;
    const m = headerMap_(sh);
    x[1].forEach(function (h) {
      if (!m[h]) return;
      const rng = sh.getRange(2, m[h], sh.getLastRow() - 1, 1);
      const v = rng.getValues();
      let changed = false;
      v.forEach(function (r) { if (String(r[0]).trim().toUpperCase() === 'CI') { r[0] = 'CA'; changed = true; } });
      if (changed) rng.setValues(v);
    });
  });
  setState_('Renamed v0.11', 'yes');
  MIG011_ = true;
}
let MIG012_ = false;
function migrateV012_() {
  if (MIG012_) return;
  if (getState_('Stations v0.12') === 'yes') { MIG012_ = true; return; }
  const sh = SpreadsheetApp.getActive().getSheetByName(S.STATIONS);
  if (sh) {
    ensureHeaders_(sh, HEADERS['Stations']);
    const m = headerMap_(sh);
    if (m['Roles'] && sh.getLastRow() > 1) {
      const rng = sh.getRange(2, m['Roles'], sh.getLastRow() - 1, 1);
      const v = rng.getValues();
      let changed = false;
      v.forEach(function (r) {
        const list = rolesOf_(r[0]);
        const want = rolesCell_(list);
        if (String(r[0]) !== want) { r[0] = want; changed = true; }
      });
      if (changed) rng.setValues(v);
    }
  }
  setState_('Stations v0.12', 'yes');
  MIG012_ = true;
}
function rolesOf_(v) {
  return String(v || '').split(/[\n,]+/).map(function (x) { return x.replace(/^[•\-\s]+/, '').trim(); }).filter(String);
}
function rolesCell_(list) {
  return (list || []).map(function (r) { return '• ' + r; }).join('\n');
}
function places_() {
  migrateV011_();
  migrateV012_();
  const out = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.STATIONS);
  if (!sh) return out;
  rows_(sh).forEach(function (r) {
    const code = String(r['Code'] || '').trim().toUpperCase();
    if (!code) return;
    out[code] = {
      code: code, name: String(r['Name'] || code), label: String(r['Short Label'] || code),
      type: String(r['Type'] || 'Station'), active: r['Active'] === true,
      roles: rolesOf_(r['Roles']),
      min: +r['Min Team Size'] || 0, max: +r['Max Volunteers'] || 0, chairs: +r['Chair Capacity'] || 0, beds: +r['Bed Capacity'] || 0,
      description: String(r['Description'] || '').trim()
    };
  });
  return out;
}
function tz_() { return getSetting_('Time Zone') || 'Asia/Manila'; }
function todayYmd_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function statusToday_(ymd) {
  const out = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.STATUS);
  if (!sh) return out;
  const tz = tz_();
  rows_(sh).forEach(function (r) {
    const d = toDate_(r['Date']);
    if (!d || dayOf_(d, tz) !== ymd) return;
    out[String(r['Code']).toUpperCase()] = {
      status: String(r['Status'] || STATUS.INACTIVE), organization: String(r['Organization'] || ''),
      personnel: +r['Personnel'] || 0, until: r['Until'] instanceof Date ? r['Until'] : (r['Until'] ? String(r['Until']) : ''),
      chairsUsed: +r['Chairs Used'] || 0, bedsUsed: +r['Beds Used'] || 0,
      chairCap: capNum_(r['Chair Capacity']), bedCap: capNum_(r['Bed Capacity']), capAt: r['Capacity Changed At'] || ''
    };
  });
  return out;
}
function capNum_(v) { return v === '' || v === null || v === undefined || isNaN(+v) ? '' : Math.max(0, Math.round(+v)); }
function layoutCaps_(ymd) {
  const sh = SpreadsheetApp.getActive().getSheetByName(S.LAYOUTS);
  const out = {};
  if (!sh) return out;
  const rows = rows_(sh);
  let use = '';
  rows.forEach(function (r) {
    const d = String(r['Layout'] || '');
    if (d.indexOf('Day · ') === 0 && d.slice(6) <= ymd && d > use) use = d;
  });
  if (use) rows.forEach(function (r) {
    if (String(r['Layout']) === use) out[String(r['Code']).toUpperCase()] = { chairs: capNum_(r['Chairs']), beds: capNum_(r['Beds']) };
  });
  return out;
}
function capOf_(st, code) {
  const s = st.status[code] || {}, l = (st.caps || {})[code] || {}, p = st.places[code] || {};
  const pick = function (a, b, c) { return a !== '' && a !== undefined ? a : b !== '' && b !== undefined ? b : c || 0; };
  return { chairs: pick(s.chairCap, l.chairs, p.chairs), beds: pick(s.bedCap, l.beds, p.beds) };
}
function dayState_(ymd) {
  if (!DAY_FRESH_) loadTabs_(dayTabs_());
  DAY_FRESH_ = false;
  ymd = ymd || todayYmd_();
  const tz = tz_();
  const times = timesForDay_(ymd, tz);
  const people = {};
  Object.keys(times).forEach(function (id) {
    const t = times[id];
    if (!t.tin) return;
    people[id] = { id: id, tin: t.start, tout: t.tout, auto: t.auto, state: t.tout ? STATE.OUT : STATE.BASE,
                   place: '', role: '', team: '', teamRole: '', since: t.start, from: t.from, stints: t.stints };
  });
  const teams = {};
  const tsh = SpreadsheetApp.getActive().getSheetByName(S.TEAMS);
  if (tsh) rows_(tsh).forEach(function (r) {
    const id = String(r['Team ID'] || '');
    if (!id) return;
    const created = r['Created At'] instanceof Date ? r['Created At'] : new Date(0);
    if (dayOf_(created, tz) !== ymd) return;
    teams[id] = { id: id, place: String(r['For']).toUpperCase(), created: created, removed: !!r['Removed At'] };
  });
  const live = Object.keys(teams).map(function (k) { return teams[k]; }).filter(function (t) { return !t.removed; });
  const byPlace = {};
  live.sort(function (a, b) { return a.created - b.created || (a.id < b.id ? -1 : 1); })
    .forEach(function (t) { (byPlace[t.place] = byPlace[t.place] || []).push(t); });
  Object.keys(byPlace).forEach(function (p) {
    byPlace[p].forEach(function (t, i) { t.letter = String.fromCharCode(65 + i); t.label = 'Standby ' + t.letter + ' for ' + p; });
  });
  const dsh = SpreadsheetApp.getActive().getSheetByName(S.DEPLOY);
  if (dsh) rows_(dsh).forEach(function (r) {
    const when = r['When'];
    if (!(when instanceof Date) || dayOf_(when, tz) !== ymd) return;
    const p = people[String(r['Volunteer ID']).toUpperCase()];
    if (!p || p.state === STATE.OUT) return;
    if (p.stints.length > 1 && when < p.tin) return;
    const act = String(r['Action']);
    if (act === 'Team Role') {
      p.team = String(r['Team']); p.teamRole = String(r['Role'] || ROLE.MEMBER);
      return;
    }
    if (act === 'Deploy' || act === 'Move' || act === 'Swap In') {
      p.state = STATE.DEPLOYED; p.place = String(r['Place']).toUpperCase(); p.role = String(r['Role'] || ROLE.MEMBER); p.team = ''; p.teamRole = '';
    } else if (act === 'Standby') {
      p.state = STATE.STANDBY; p.place = String(r['Place']).toUpperCase(); p.role = String(r['Role'] || ROLE.MEMBER);
      p.team = String(r['Team']); p.teamRole = '';
    } else if (act === 'Call Back' || act === 'Swap Out' || act === 'Team Removed') {
      p.state = STATE.BASE; p.place = ''; p.role = ''; p.team = ''; p.teamRole = '';
    }
    p.since = when;
  });
  Object.keys(people).forEach(function (id) {
    const p = people[id];
    if (p.state !== STATE.DEPLOYED && p.state !== STATE.STANDBY) return;
    if (!(p.from > p.tin) || p.since >= p.from) return;
    const only = p.role === ROLE.TL || p.role === ROLE.ATL || (p.place === 'BASE' && !/ · Member$/.test(p.role) && !baseShared_(p.role));
    if (only && Object.keys(people).some(function (k) {
      const o = people[k];
      return k !== id && o.state === p.state && o.place === p.place && o.role === p.role && o.team === p.team;
    })) { p.state = STATE.BASE; p.place = ''; p.role = ''; p.team = ''; p.teamRole = ''; p.since = p.from; }
  });
  Object.keys(people).forEach(function (id) {
    const p = people[id];
    if (p.state === STATE.STANDBY && (!teams[p.team] || teams[p.team].removed)) { p.state = STATE.BASE; p.place = ''; p.role = ''; p.team = ''; }
    if (p.state === STATE.DEPLOYED && p.team && (!teams[p.team] || teams[p.team].removed)) { p.team = ''; p.teamRole = ''; }
  });
  return { ymd: ymd, people: people, teams: teams, byPlace: byPlace, places: places_(), status: statusToday_(ymd), caps: layoutCaps_(ymd) };
}
function baseShared_(name) { return baseRoles_().some(function (r) { return r.name === name && r.kind === BASE_KIND.RUNNER; }); }
function statusOf_(st, code) {
  const p = st.places[code];
  if (p && p.type === 'Base') return 'Base';
  return (st.status[code] || {}).status || STATUS.INACTIVE;
}
function membersAt_(st, code, state, team) {
  return Object.keys(st.people).map(function (k) { return st.people[k]; }).filter(function (p) {
    return p.state === state && p.place === code && (!team || p.team === team);
  });
}
const ACTIONS = {
  assignBase: function (st, officer, d, device) { return assignBase_(st, officer, d, device); },
  startRun: function (st, officer, d, device) { return startRun_(st, officer, d, device); },
  endRun: function (st, officer, d, device) { return endRun_(st, officer, d, device); },
  addBaseRole: function (st, officer, d, device) { return addBaseRole_(st, officer, d, device); },
  removeBaseRole: function (st, officer, d, device) { return removeBaseRole_(st, officer, d, device); },
  deploy: function (st, officer, d, device) {
    const people = (d.ids && d.ids.length ? d.ids : [d.id]).map(function (id) { return needPerson_(st, id); });
    const code = String(d.to || '').toUpperCase();
    const place = needPlace_(st, code);
    if (place.type === 'Base') throw new Error('Give a Base role from Base\'s card, or call the person back to Base.');
    const status = statusOf_(st, code);
    if (status === STATUS.INACTIVE) throw new Error(place.name + ' is Inactive today.');
    const roles = people.map(function (p, i) { return (d.roles && d.roles[i]) || d.role || ROLE.MEMBER; });
    if (!d.roles && people.length > 1 && roles[0] !== ROLE.MEMBER && roles[0] !== ROLE.SUPPORT) {
      throw new Error('When sending several, give each person a role (or send leaders one at a time).');
    }
    const ids = people.map(function (p) { return p.id; });
    const already = membersAt_(st, code, STATE.DEPLOYED).filter(function (x) { return ids.indexOf(x.id) === -1; });
    const total = already.length + people.length;
    const problems = [];
    if (status === STATUS.OCCUPIED) {
      roles.forEach(function (r, i) {
        if (r !== ROLE.MEMBER && r !== ROLE.SUPPORT) throw new Error(place.name + ' is Occupied: our volunteers go there as Support only.');
        roles[i] = ROLE.SUPPORT;
      });
      const supportAfter = already.filter(function (x) { return x.role === ROLE.SUPPORT; }).length + people.length;
      if (supportAfter < BUDDY_MIN) problems.push('Buddy system: Support goes in twos or threes');
    } else if (!already.length) {
      const need = Math.max(place.min || 0, BUDDY_MIN);
      if (total < need) problems.push(place.name + ' needs at least ' + need + ' (sending ' + total + ')');
    }
    const placed = already.slice();
    roles.forEach(function (r, i) { checkRole_(place, r, placed); placed.push({ id: ids[i], role: r }); });
    if (problems.length && !d.anyway) throw new Error(problems.join('. ') + '. Send them together, or use Deploy anyway.');
    const override = problems.length > 0;
    const batch = d.batch || (people.length > 1 ? 'GR-' + Date.now() : '');
    const rows = people.map(function (p, i) {
      const action = p.state === STATE.DEPLOYED ? 'Move' : 'Deploy';
      const k = (d.kind || (already.length ? 'Top-up' : (action === 'Move' ? 'Move' : 'Deploy'))) + (override ? ' (override)' : '');
      return [p, action, code, roles[i], '', fromOf_(st, p), k, batch];
    });
    logDeploy_(rows, officer, device, d.opId);
    const warnings = [];
    if (override) warnings.push('Override: ' + problems.join('. ') + '.');
    if (place.max && total > place.max) warnings.push(place.name + ' is over capacity: ' + total + ' of ' + place.max + '.');
    if (place.min && total < place.min && status === STATUS.ACTIVE) warnings.push(place.name + ' is below its minimum: ' + total + ' of ' + place.min + '.');
    return { message: people.map(function (p) { return nameOf_(p.id); }).join(', ') + ' deployed to ' + place.name +
      ' (' + rows[0][6] + ')', warnings: warnings };
  },
  callBack: function (st, officer, d, device) {
    const p = needPerson_(st, d.id);
    if (p.state === STATE.BASE) return { message: nameOf_(p.id) + ' is already at Base', warnings: [] };
    logDeploy_([[p, 'Call Back', 'BASE', '', '', fromOf_(st, p), 'Call Back', '']], officer, device, d.opId);
    return { message: nameOf_(p.id) + ' called back to Base', warnings: [] };
  },
  callBackAll: function (st, officer, d, device) {
    const code = String(d.code || '').toUpperCase();
    const place = st.places[code];
    if (!place) throw new Error('Unknown place: ' + code);
    const here = membersAt_(st, code, STATE.DEPLOYED);
    if (!here.length) return { message: 'Nobody is deployed at ' + place.name, warnings: [] };
    const batch = 'CB-' + Date.now();
    logDeploy_(here.map(function (p) { return [p, 'Call Back', 'BASE', '', '', code, 'Call Back (all)', batch]; }), officer, device, d.opId);
    return { message: here.length + ' called back from ' + place.name + ' to Base', warnings: [] };
  },
  moveAll: function (st, officer, d, device) {
    const from = String(d.from || '').toUpperCase();
    const to = String(d.to || '').toUpperCase();
    if (from === to) throw new Error('Pick a different place to move them to.');
    const src = st.places[from];
    if (!src) throw new Error('Unknown place: ' + from);
    const dest = needPlace_(st, to);
    const here = membersAt_(st, from, STATE.DEPLOYED);
    if (!here.length) throw new Error('Nobody is deployed at ' + src.name + '.');
    const occupied = statusOf_(st, to) === STATUS.OCCUPIED;
    const taken = {};
    membersAt_(st, to, STATE.DEPLOYED).forEach(function (x) { taken[x.role] = true; });
    const roles = here.map(function (p) {
      if (occupied) return ROLE.SUPPORT;
      const r = p.role === ROLE.SUPPORT ? ROLE.MEMBER : p.role;
      if ((r === ROLE.TL || r === ROLE.ATL) && (dest.roles.indexOf(r) === -1 || taken[r])) return ROLE.MEMBER;
      if (r === ROLE.TL || r === ROLE.ATL) taken[r] = true;
      return r;
    });
    const res = ACTIONS.deploy(st, officer, { ids: here.map(function (p) { return p.id; }), roles: roles, to: to,
      anyway: d.anyway, opId: d.opId, batch: 'MV-' + Date.now(), kind: 'Move (all)' }, device);
    res.message = here.length + ' moved from ' + src.name + ' to ' + dest.name;
    return res;
  },
  sameAsYesterday: function (st, officer, d, device) {
    const sh = SpreadsheetApp.getActive().getSheetByName(S.STATUS);
    const tz = tz_();
    let last = '';
    if (sh) rows_(sh).forEach(function (r) {
      const dt = toDate_(r['Date']);
      if (!dt) return;
      const ymd = Utilities.formatDate(dt, tz, 'yyyy-MM-dd');
      if (ymd < st.ymd && ymd > last) last = ymd;
    });
    if (!last) throw new Error('There is no earlier day with station statuses to copy.');
    const prev = statusToday_(last);
    const only = Array.isArray(d.only) ? d.only.map(function (c) { return String(c).toUpperCase(); }) : null;
    let skipped = 0;
    const codes = Object.keys(prev).filter(function (c) {
      const ok = prev[c].status === STATUS.ACTIVE && st.places[c] && st.places[c].active && st.places[c].type !== 'Base' &&
        statusOf_(st, c) === STATUS.INACTIVE;
      if (ok && only && only.indexOf(c) === -1) { skipped++; return false; }
      return ok;
    });
    codes.forEach(function (c) { ACTIONS.status(st, officer, { code: c, status: STATUS.ACTIVE }, device); });
    return { message: (codes.length ? codes.length + ' place(s) set Active, as on ' + last : 'Nothing to change: no place from ' + last + ' is still Inactive') +
             (skipped ? '; ' + skipped + ' skipped (no pin on the map)' : ''), codes: codes, warnings: [] };
  },
  createTeam: function (st, officer, d, device) {
    const code = String(d.for || '').toUpperCase();
    const place = needPlace_(st, code);
    if (place.type === 'Base') throw new Error('Standby Teams are for stations and positions, not Base.');
    const sh = sheet_(S.TEAMS);
    const given = String(d.id || '');
    const id = /^T[0-9A-Za-z-]{6,60}$/.test(given) ? given
      : 'T' + Utilities.formatDate(new Date(), tz_(), 'yyMMdd-HHmmss') + '-' + Math.floor(Math.random() * 1000) + '-' + code;
    if (st.teams[id]) return { message: 'Already done (sent twice)', team: id, warnings: [] };
    const at = actionTime_();
    appendRows_(sh, [[id, code, device === TEST_DEVICE ? TEST_DEVICE : officer, at, '']]);
    st.teams[id] = { id: id, place: code, created: at, removed: false };
    (st.byPlace[code] = st.byPlace[code] || []).push(st.teams[id]);
    reletter_(st, code);
    return { message: st.teams[id].label + ' created', team: id, warnings: [] };
  },
  removeTeam: function (st, officer, d, device) {
    const t = needTeam_(st, d.team);
    const members = membersAt_(st, t.place, STATE.STANDBY, t.id);
    logDeploy_(members.map(function (p) { return [p, 'Team Removed', 'BASE', '', t.id, t.label, 'Team Removed', '']; }), officer, device, d.opId);
    markTeamRemoved_(t.id);
    return { message: t.label + ' removed; ' + members.length + ' member(s) back at Base. Later teams move up a letter.', warnings: [] };
  },
  standby: function (st, officer, d, device) {
    const p = needPerson_(st, d.id);
    const t = needTeam_(st, d.team);
    const place = st.places[t.place];
    const role = d.role || ROLE.MEMBER;
    const team = teamPeople_(st, t);
    checkRole_(place, role, team.all.filter(function (x) { return x.id !== p.id; }).map(function (x) { return { id: x.id, role: x.teamRole || x.role }; }));
    if (p.state === STATE.DEPLOYED && p.place === t.place && p.role === ROLE.SUPPORT) {
      logDeploy_([[p, 'Team Role', t.place, role, t.id, 'Support at ' + t.place, 'Standby', '']], officer, device, d.opId);
      return { message: nameOf_(p.id) + ' (Support at ' + place.name + ') named ' + role + ' of ' + t.label, warnings: [] };
    }
    logDeploy_([[p, 'Standby', t.place, role, t.id, fromOf_(st, p), 'Standby', '']], officer, device, d.opId);
    return { message: nameOf_(p.id) + ' put on ' + t.label + (role !== ROLE.MEMBER ? ' as ' + role : ''), warnings: [] };
  },
  swap: function (st, officer, d, device) {
    const t = needTeam_(st, d.team);
    const place = st.places[t.place];
    const before = statusOf_(st, t.place);
    if (before !== STATUS.ACTIVE && before !== STATUS.OCCUPIED) throw new Error(place.name + ' is Inactive today: set it Active first.');
    if (before === STATUS.OCCUPIED) ACTIONS.status(st, officer, { code: t.place, status: STATUS.ACTIVE }, device);
    const incoming = membersAt_(st, t.place, STATE.STANDBY, t.id);
    const ready = teamReadiness_(st, t);
    if (!ready.ready && !d.anyway) throw new Error(t.label + ' is not ready: ' + ready.text + '. Use Swap anyway to send them now.');
    if (!incoming.length && !ready.size) throw new Error(t.label + ' has no members.');
    const here = membersAt_(st, t.place, STATE.DEPLOYED);
    const staying = here.filter(function (p) { return p.role === ROLE.SUPPORT; });
    const outgoing = here.filter(function (p) { return p.role !== ROLE.SUPPORT; });
    const batch = 'SW-' + Date.now();
    const kind = ready.ready ? 'Swap' : 'Swap (override)';
    const rows = outgoing.map(function (p) { return [p, 'Swap Out', 'BASE', '', '', place.code, kind, batch]; })
      .concat(staying.map(function (p) {
        return [p, 'Swap In', t.place, p.team === t.id && p.teamRole ? p.teamRole : ROLE.MEMBER, t.id, 'Support at ' + place.code, kind, batch];
      }))
      .concat(incoming.map(function (p) { return [p, 'Swap In', t.place, p.role, t.id, t.label, kind, batch]; }));
    logDeploy_(rows, officer, device, d.opId);
    markTeamRemoved_(t.id);
    return { message: t.label + ' swapped in: ' + incoming.length + ' on' + (staying.length ? ', ' + staying.length + ' Support stayed on as Members' : '') +
      ', ' + outgoing.length + ' back to Base.' + (before === STATUS.OCCUPIED ? ' ' + place.name + ' is now Active.' : ''), warnings: [] };
  },
  status: function (st, officer, d, device) {
    const code = String(d.code || '').toUpperCase();
    const place = needPlace_(st, code);
    const status = [STATUS.ACTIVE, STATUS.OCCUPIED, STATUS.INACTIVE].indexOf(d.status) !== -1 ? d.status : null;
    if (!status) throw new Error('Status must be Active, Occupied or Inactive.');
    if (status === STATUS.OCCUPIED && place.type !== 'Station') {
      throw new Error('Only stations can be Occupied. ' + place.name + ' is a ' + String(place.type).toLowerCase() + ': set it Active or Inactive.');
    }
    if (status === STATUS.INACTIVE) {
      const here = membersAt_(st, code, STATE.DEPLOYED);
      if (here.length) throw new Error(place.name + ' still has ' + here.length + ' volunteer(s). Move or call them back first.');
    }
    const cur = st.status[code] || {};
    const org = String(d.organization !== undefined ? d.organization : cur.organization || '').trim();
    const personnel = d.personnel !== undefined ? +d.personnel : cur.personnel || 0;
    const until = d.until !== undefined ? parseUntil_(d.until, st.ymd) : cur.until || '';
    if (status === STATUS.OCCUPIED) {
      if (!org) throw new Error('Occupied needs the organization holding ' + place.name + '.');
      if (!(personnel >= 1)) throw new Error('Occupied needs how many personnel ' + org + ' has at ' + place.name + '.');
      if (!until) throw new Error('Occupied needs until what time ' + org + ' stays (or "Unknown").');
    }
    const sh = sheet_(S.STATUS);
    let map = headerMap_(sh);
    if (!map['Capacity Changed At']) { ensureHeaders_(sh, HEADERS['Station Status']); map = headerMap_(sh); }
    const row = new Array(sh.getLastColumn()).fill('');
    row[map['Date'] - 1] = toDate_(st.ymd);
    row[map['Code'] - 1] = code;
    row[map['Status'] - 1] = status;
    row[map['Organization'] - 1] = status === STATUS.OCCUPIED ? org : '';
    row[map['Personnel'] - 1] = status === STATUS.OCCUPIED ? personnel : '';
    row[map['Until'] - 1] = status === STATUS.OCCUPIED ? until : '';
    row[map['Chairs Used'] - 1] = d.chairsUsed !== undefined ? +d.chairsUsed : cur.chairsUsed || 0;
    row[map['Beds Used'] - 1] = d.bedsUsed !== undefined ? +d.bedsUsed : cur.bedsUsed || 0;
    const capChanged = d.chairCap !== undefined || d.bedCap !== undefined;
    row[map['Chair Capacity'] - 1] = d.chairCap !== undefined ? capNum_(d.chairCap) : capNum_(cur.chairCap);
    row[map['Bed Capacity'] - 1] = d.bedCap !== undefined ? capNum_(d.bedCap) : capNum_(cur.bedCap);
    row[map['Capacity Changed At'] - 1] = capChanged ? actionTime_() : cur.capAt || '';
    row[map['Updated By'] - 1] = device === TEST_DEVICE ? TEST_DEVICE : officer;
    row[map['Updated At'] - 1] = actionTime_();
    const n = sh.getLastRow() - 1;
    let target = 0;
    if (n > 0) {
      const tz = tz_();
      sh.getRange(2, 1, n, sh.getLastColumn()).getValues().forEach(function (r, i) {
        const dt = toDate_(r[map['Date'] - 1]);
        if (dt && dayOf_(dt, tz) === st.ymd && String(r[map['Code'] - 1]).toUpperCase() === code) target = i + 2;
      });
    }
    if (target) sh.getRange(target, 1, 1, row.length).setValues([row]); else appendRows_(sh, [row]);
    forget_(sh);
    st.status[code] = { status: status, organization: row[map['Organization'] - 1], personnel: row[map['Personnel'] - 1] || 0,
                        until: row[map['Until'] - 1], chairsUsed: row[map['Chairs Used'] - 1], bedsUsed: row[map['Beds Used'] - 1],
                        chairCap: row[map['Chair Capacity'] - 1], bedCap: row[map['Bed Capacity'] - 1], capAt: row[map['Capacity Changed At'] - 1] };
    notePullouts_(st.status);
    return { message: place.name + ' set to ' + status, warnings: [] };
  },
  saveLayout: function (st, officer, d) {
    const name = String(d.layout || '').trim();
    if (!name || !Array.isArray(d.pins)) throw new Error('A layout needs a name and its pins.');
    const sh = sheet_(S.LAYOUTS);
    ensureHeaders_(sh, HEADERS['Layouts']);
    const map = headerMap_(sh);
    const n = sh.getLastRow() - 1;
    const keep = n > 0 ? sh.getRange(2, 1, n, sh.getLastColumn()).getValues()
      .filter(function (r) { return String(r[map['Layout'] - 1]) !== name; }) : [];
    const now = new Date();
    const rows = d.pins.map(function (p) {
      const r = new Array(sh.getLastColumn()).fill('');
      r[map['Layout'] - 1] = name; r[map['Code'] - 1] = String(p.code).toUpperCase();
      r[map['X'] - 1] = +p.x; r[map['Y'] - 1] = +p.y; r[map['Map Version'] - 1] = d.mapVersion || '';
      r[map['Level'] - 1] = PIN_LEVELS.indexOf(p.level) !== -1 ? p.level : PIN_LEVELS[0];
      r[map['Chairs'] - 1] = capNum_(p.chairs); r[map['Beds'] - 1] = capNum_(p.beds);
      r[map['Saved By'] - 1] = officer; r[map['Saved At'] - 1] = now;
      return r;
    });
    if (n > 0) sh.getRange(2, 1, n, sh.getLastColumn()).clearContent();
    const all = keep.concat(rows);
    if (all.length) { ensureSize_(sh, all.length + 1, sh.getLastColumn()); sh.getRange(2, 1, all.length, sh.getLastColumn()).setValues(all); }
    forget_(sh);
    let marks = '';
    if (Array.isArray(d.markups)) { saveMarkups_(name, d.markups, officer); marks = ', ' + d.markups.length + ' markup(s)'; }
    return { message: 'Layout "' + name + '" saved (' + rows.length + ' pins' + marks + ')', warnings: [] };
  },
  savePlace: function (st, officer, d) {
    const sh = sheet_(S.STATIONS);
    ensureHeaders_(sh, HEADERS['Stations']);
    const m = headerMap_(sh);
    const clean = function (v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); };
    const num = function (v) { return v === '' || v == null || isNaN(+v) ? '' : Math.max(0, Math.round(+v)); };
    const roles = Array.isArray(d.roles) ? d.roles.filter(function (r) { return r === ROLE.TL || r === ROLE.ATL; }) : null;
    let code = clean(d.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const existing = code ? st.places[code] : null;
    if (d.isNew) {
      const type = d.type === 'Position' ? 'Position' : d.type === 'Station' ? 'Station' : '';
      if (!type) throw new Error('Choose Station or Position.');
      const name = clean(d.name, 40);
      if (!name) throw new Error('Type a name for the new place.');
      if (!code) code = nextCode_(st.places, type, d.label || name);
      if (code === 'BASE') throw new Error('BASE is kept for Base. Choose another code.');
      if (existing && existing.active) throw new Error('The code ' + code + ' is already used by ' + existing.name + '. Choose another short label.');
      const label = clean(d.label, 8) || code;
      const values = { 'Code': code, 'Name': name, 'Short Label': label, 'Type': type,
        'Roles': rolesCell_(roles || (type === 'Station' ? [ROLE.TL, ROLE.ATL] : [])),
        'Min Team Size': num(d.min), 'Max Volunteers': num(d.max), 'Active': true, 'Description': clean(d.description, 80),
        'Chair Capacity': num(d.chairs), 'Bed Capacity': num(d.beds) };
      const row = existing ? findRow_(sh, m['Code'], code) : 0;
      if (row) {
        Object.keys(values).forEach(function (h) { if (m[h]) sh.getRange(row, m[h]).setValue(values[h]); });
      } else {
        const r = new Array(sh.getLastColumn()).fill('');
        Object.keys(values).forEach(function (h) { if (m[h]) r[m[h] - 1] = values[h]; });
        const at = lastDataRow_(sh, m['Code']) + 1;
        ensureSize_(sh, at, r.length);
        sh.getRange(at, 1, 1, r.length).setValues([r]);
        try { sh.getRange(at, m['Active']).insertCheckboxes().setValue(true); } catch (e) {  }
      }
      forget_(sh);
      return { message: (existing ? name + ' brought back' : name + ' added') + ' (code ' + code + '). Place its pin on the map.',
               code: code, places: places_(), warnings: [] };
    }
    if (!existing) throw new Error('Unknown place: ' + (code || '(none)'));
    const row = findRow_(sh, m['Code'], code);
    const set = {};
    if (d.description !== undefined) set['Description'] = clean(d.description, 80);
    if (existing.type !== 'Base') {
      if (d.name !== undefined) { if (!clean(d.name, 40)) throw new Error('A place needs a name.'); set['Name'] = clean(d.name, 40); }
      if (d.label !== undefined) set['Short Label'] = clean(d.label, 8) || code;
      if (roles) set['Roles'] = rolesCell_(roles);
      if (d.min !== undefined) set['Min Team Size'] = num(d.min);
      if (d.max !== undefined) set['Max Volunteers'] = num(d.max);
      if (d.chairs !== undefined) set['Chair Capacity'] = num(d.chairs);
      if (d.beds !== undefined) set['Bed Capacity'] = num(d.beds);
    }
    Object.keys(set).forEach(function (h) { if (m[h]) sh.getRange(row, m[h]).setValue(set[h]); });
    forget_(sh);
    return { message: existing.name + ' updated', code: code, places: places_(), warnings: [] };
  },
  markCard: function (st, officer, d, device) {
    const card = String(d.card || '').trim().toUpperCase();
    const sh = sheet_(S.IDS);
    let m = headerMap_(sh);
    if (!m['Card Status']) { ensureHeaders_(sh, ['Card Status']); m = headerMap_(sh); }
    const row = isSpare_(card) ? findRow_(sh, m['ID'], card) : 0;
    if (row < 2) throw new Error(card + ' is not a Spare ID on the IDs tab.');
    const old = String(sh.getRange(row, m['Card Status']).getValue() || ''), now = d.lost ? 'Lost' : '';
    if (old !== now) {
      sh.getRange(row, m['Card Status']).setValue(now);
      forget_(sh);
      const log = sheet_(S.CHANGES), lm = headerMap_(log);
      const r = new Array(log.getLastColumn()).fill('');
      r[lm['Change ID'] - 1] = d.opId || 'CARD-' + Date.now();
      r[lm['When'] - 1] = actionTime_(); r[lm['Person ID'] - 1] = card; r[lm['Name'] - 1] = 'Spare ID';
      r[lm['Field'] - 1] = 'Card Status'; r[lm['Old Value'] - 1] = old || 'In use'; r[lm['New Value'] - 1] = now || 'Found';
      r[lm['Officer'] - 1] = officer; r[lm['Device'] - 1] = device;
      appendRows_(log, [r]);
      resetWalkinCaches_();
    }
    return { message: card + (d.lost ? ' marked as lost' : ' is back in use'), warnings: [] };
  },
  removePlace: function (st, officer, d) {
    const code = String(d.code || '').toUpperCase();
    const place = st.places[code];
    if (!place || !place.active) throw new Error('Unknown place: ' + code);
    if (place.type === 'Base') throw new Error('Base can\'t be removed.');
    if (statusOf_(st, code) !== STATUS.INACTIVE) throw new Error('Set ' + place.name + ' Inactive first.');
    if (membersAt_(st, code, STATE.DEPLOYED).length) throw new Error(place.name + ' still has volunteers. Move or call them back first.');
    if ((st.byPlace[code] || []).length) throw new Error(place.name + ' still has a Standby Team. Remove it first.');
    const sh = sheet_(S.STATIONS);
    const m = headerMap_(sh);
    const row = findRow_(sh, m['Code'], code);
    if (row) sh.getRange(row, m['Active']).setValue(false);
    forget_(sh);
    return { message: place.name + ' removed. You can bring it back with + Add place.', code: code, places: places_(), warnings: [] };
  }
};
function nextCode_(places, type, label) {
  if (type === 'Station') {
    let n = 1;
    Object.keys(places).forEach(function (c) { const x = c.match(/^S(\d+)$/); if (x) n = Math.max(n, +x[1] + 1); });
    return 'S' + n;
  }
  const base = String(label || 'P').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'P';
  let code = base, i = 2;
  while (places[code] && places[code].active) code = base + (i++);
  return code;
}
function markups_() {
  const out = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.MARKUPS);
  if (!sh) return out;
  const parts = {};
  rows_(sh).forEach(function (r) {
    const name = String(r['Layout'] || '');
    if (!name) return;
    (parts[name] = parts[name] || []).push([+r['Part'] || 1, String(r['Data'] || '')]);
  });
  Object.keys(parts).forEach(function (name) {
    const text = parts[name].sort(function (a, b) { return a[0] - b[0]; }).map(function (p) { return p[1]; }).join('');
    try { out[name] = JSON.parse(text) || []; } catch (e) { out[name] = []; }
  });
  return out;
}
function saveMarkups_(name, items, officer) {
  const sh = sheet_(S.MARKUPS);
  ensureHeaders_(sh, HEADERS['Markups']);
  const map = headerMap_(sh);
  const n = sh.getLastRow() - 1;
  const keep = n > 0 ? sh.getRange(2, 1, n, sh.getLastColumn()).getValues()
    .filter(function (r) { return String(r[map['Layout'] - 1]) !== name; }) : [];
  const text = JSON.stringify(items.slice(0, 2000));
  const now = new Date();
  const rows = [];
  for (let i = 0, part = 1; i < text.length || part === 1; i += MARKUP_PART, part++) {
    const r = new Array(sh.getLastColumn()).fill('');
    r[map['Layout'] - 1] = name; r[map['Part'] - 1] = part; r[map['Data'] - 1] = text.slice(i, i + MARKUP_PART);
    r[map['Saved By'] - 1] = officer; r[map['Saved At'] - 1] = now;
    rows.push(r);
    if (i + MARKUP_PART >= text.length) break;
  }
  if (n > 0) sh.getRange(2, 1, n, sh.getLastColumn()).clearContent();
  const all = keep.concat(rows);
  ensureSize_(sh, all.length + 1, sh.getLastColumn());
  sh.getRange(2, map['Data'], all.length, 1).setNumberFormat('@');
  sh.getRange(2, 1, all.length, sh.getLastColumn()).setValues(all);
  forget_(sh);
}
function parseUntil_(v, ymd) {
  if (v instanceof Date) return v;
  const t = String(v || '').trim();
  if (!t) return '';
  if (/^unknown$/i.test(t)) return 'Unknown';
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
  if (m) {
    let h = +m[1];
    if (m[3]) { h = h % 12 + (/pm/i.test(m[3]) ? 12 : 0); }
    return Utilities.parseDate(ymd + ' ' + String(h).padStart(2, '0') + ':' + m[2], tz_(), 'yyyy-MM-dd HH:mm');
  }
  const d = new Date(t);
  if (!isNaN(d)) return d;
  throw new Error('Until must be a time like 6:00 PM, or "Unknown".');
}
function teamPeople_(st, t) {
  const standby = membersAt_(st, t.place, STATE.STANDBY, t.id);
  const support = membersAt_(st, t.place, STATE.DEPLOYED).filter(function (x) { return x.role === ROLE.SUPPORT; });
  return { standby: standby, support: support, all: standby.concat(support) };
}
function teamReadiness_(st, t) {
  const place = st.places[t.place];
  const tp = teamPeople_(st, t);
  const roles = tp.standby.map(function (x) { return x.role; })
    .concat(tp.support.filter(function (x) { return x.team === t.id; }).map(function (x) { return x.teamRole; }));
  const size = tp.all.length;
  const min = Math.max(place.min || 0, size ? 0 : 1);
  const missing = [ROLE.TL, ROLE.ATL].filter(function (r) { return place.roles.indexOf(r) !== -1 && roles.indexOf(r) === -1; });
  const parts = [];
  if (min && size < min) parts.push(size + ' of ' + min);
  if (missing.length) parts.push('needs ' + missing.join(' and '));
  return { ready: !parts.length, size: size, support: tp.support.length,
           text: parts.length ? parts.join(', ') : 'ready (' + size + ')' };
}
function needPerson_(st, id) {
  const p = st.people[String(id || '').trim().toUpperCase()];
  if (!p) throw new Error(String(id) + ' has not timed in today.');
  if (p.state === STATE.OUT) throw new Error(nameOf_(p.id) + ' has already timed out today.');
  return p;
}
function needPlace_(st, code) {
  const p = st.places[code];
  if (!p || !p.active) throw new Error('Unknown or inactive place: ' + code);
  return p;
}
function needTeam_(st, id) {
  const t = st.teams[String(id || '')];
  if (!t || t.removed) throw new Error('That Standby Team no longer exists.');
  return t;
}
function checkRole_(place, role, others) {
  if (role === ROLE.MEMBER || role === ROLE.SUPPORT) return;
  if (place.roles.indexOf(role) === -1) throw new Error(place.name + ' has no ' + role + ' role.');
  const taken = others.filter(function (x) { return x.role === role; })[0];
  if (taken) throw new Error(role + ' is already ' + nameOf_(taken.id) + '.');
}
function fromOf_(st, p) {
  if (p.state === STATE.DEPLOYED) return p.place;
  if (p.state === STATE.STANDBY) return (st.teams[p.team] || {}).label || p.team;
  return 'BASE';
}
function logDeploy_(rows, officer, device, opId) {
  if (!rows.length) return;
  const sh = sheet_(S.DEPLOY);
  const map = headerMap_(sh);
  const now = actionTime_();
  const received = new Date();
  const out = rows.map(function (x, i) {
    const r = new Array(sh.getLastColumn()).fill('');
    r[map['When'] - 1] = new Date(now.getTime() + i);
    r[map['Date'] - 1] = toDate_(todayYmd_());
    r[map['Volunteer ID'] - 1] = x[0].id;
    r[map['Name'] - 1] = nameOf_(x[0].id);
    r[map['Action'] - 1] = x[1];
    r[map['Place'] - 1] = x[2];
    r[map['Role'] - 1] = x[3];
    r[map['Team'] - 1] = x[4];
    r[map['From'] - 1] = x[5];
    r[map['Kind'] - 1] = x[6];
    r[map['Batch'] - 1] = x[7];
    r[map['Officer'] - 1] = officer;
    r[map['Device'] - 1] = device;
    r[map['Op ID'] - 1] = i === 0 ? (opId || '') : '';
    if (map['Received']) r[map['Received'] - 1] = received;
    return r;
  });
  appendRows_(sh, out);
  if (BATCH_ && BATCH_.st) applyRows_(BATCH_.st, rows, now);
}
function markTeamRemoved_(teamId) {
  const sh = sheet_(S.TEAMS);
  const map = headerMap_(sh);
  const row = findRow_(sh, map['Team ID'], teamId);
  if (row) sh.getRange(row, map['Removed At']).setValue(actionTime_());
  forget_(sh);
  const st = BATCH_ && BATCH_.st;
  if (st && st.teams[teamId]) { st.teams[teamId].removed = true; reletter_(st, st.teams[teamId].place); }
}
function appendRows_(sh, rows) {
  const start = sh.getLastRow() + 1;
  ensureSize_(sh, start + rows.length - 1, rows[0].length);
  sh.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  forget_(sh);
}
let NAMES_CACHE_ = null;
function nameOf_(id) {
  if (!NAMES_CACHE_) {
    NAMES_CACHE_ = {};
    const ids = SpreadsheetApp.getActive().getSheetByName(S.IDS);
    if (ids) rows_(ids).forEach(function (r) {
      const k = String(r['ID'] || '').toUpperCase();
      if (!k) return;
      NAMES_CACHE_[k] = r['Type'] === 'Doctor Card (Blank)'
        ? 'Doctor Card' + (r['Linked To'] ? ': ' + r['Linked To'] : ' (not linked)') : String(r['Name'] || k);
    });
    const tv = testVolunteers_();
    Object.keys(tv).forEach(function (k) { NAMES_CACHE_[k] = tv[k].name; });
  }
  const t = String(id).match(/^@TEST-(\d+)$/);
  return NAMES_CACHE_[id] || (t ? 'TEST volunteer ' + (+t[1]) : String(id));
}
function boardInfo_(st) {
  const now = new Date();
  const fmtT = function (d) { return Utilities.formatDate(d, tz_(), 'h:mm a'); };
  return Object.keys(st.places).map(function (k) { return st.places[k]; }).filter(function (p) { return p.active; })
    .map(function (pl) {
      const s = st.status[pl.code] || {};
      const cap = capOf_(st, pl.code);
      const status = statusOf_(st, pl.code);
      const isBase = pl.type === 'Base';
      const dep = isBase ? membersAt_(st, '', STATE.BASE) : membersAt_(st, pl.code, STATE.DEPLOYED);
      const support = dep.filter(function (x) { return x.role === ROLE.SUPPORT; });
      const byRole = function (r) { return dep.filter(function (x) { return x.role === r; }).map(function (x) { return nameOf_(x.id); }); };
      const others = dep.filter(function (x) { return x.role !== ROLE.TL && x.role !== ROLE.ATL; })
        .map(function (x) { return nameOf_(x.id) + (x.role === ROLE.SUPPORT ? ' (Support)' : ''); });
      const assigned = isBase ? baseNames_(st) : [];
      const teams = st.byPlace[pl.code] || [];
      const onStandby = isBase
        ? Object.keys(st.people).filter(function (k) { return st.people[k].state === STATE.STANDBY; }).length
        : membersAt_(st, pl.code, STATE.STANDBY).length;
      const alerts = isBase ? baseAlerts_(st) : [];
      const tl = byRole(ROLE.TL);
      if (!isBase && status === STATUS.ACTIVE && !dep.length) alerts.push(NO_VOLUNTEERS);
      if (!isBase && status === STATUS.ACTIVE && dep.length && pl.roles.indexOf(ROLE.TL) !== -1 && !tl.length) alerts.push(NO_TL);
      let occupied = '';
      if (status === STATUS.OCCUPIED) {
        const until = s.until instanceof Date ? s.until : null;
        occupied = (s.organization || 'Unknown group') + ' · ' + (s.personnel || 0) + ' personnel · until ' +
          (until ? fmtT(until) : 'unknown');
        if (pl.max) {
          const room = pl.max - (s.personnel || 0) - support.length;
          occupied += room >= 0 ? ' · room for ' + room + ' more Support' : '';
          if (room < 0) alerts.push('Over the limit by ' + (-room) + ' (max ' + pl.max + ')');
        }
        if (until) {
          const mins = (until - now) / 60000;
          if (mins <= 0) alerts.push('Pull-out time passed (' + fmtT(until) + '): confirm status');
          else if (mins <= 30) {
            const step = PULLOUT_REMINDERS.filter(function (m) { return mins <= m; }).pop();
            alerts.push((s.organization ? s.organization + ' leaves' : 'They leave') + ' in under ' + step + ' min (' + fmtT(until) + '). Standby Team ready?');
            if (!teams.length) alerts.push('No Standby Team yet');
          }
        }
      }
      if (!isBase && pl.max && status === STATUS.ACTIVE && dep.length > pl.max) alerts.push('Over capacity: ' + dep.length + ' of ' + pl.max);
      if (!isBase && pl.min && status === STATUS.ACTIVE && dep.length && dep.length < pl.min) alerts.push('Below minimum: ' + dep.length + ' of ' + pl.min);
      if (!isBase && dep.length === 1 && status === STATUS.ACTIVE) alerts.push('Alone: buddy system needs 2 or 3');
      if (status === STATUS.OCCUPIED && support.length === 1) alerts.push('1 Support alone: buddy system needs 2 or 3');
      const standbyTeams = teams.map(function (t) {
        const r = teamReadiness_(st, t);
        return { id: t.id, letter: t.letter, label: t.label, ready: r.ready, size: r.size, support: r.support,
                 text: 'Standby ' + t.letter + ': ' + r.text + (r.support ? ' (incl. ' + r.support + ' Support there)' : '') };
      });
      return { code: pl.code, name: pl.name, label: pl.label, type: pl.type, status: status, roles: pl.roles,
               teamLeader: tl, assistant: byRole(ROLE.ATL), members: assigned.concat(others), deployed: dep.length, assigned: assigned.length, min: pl.min, max: pl.max,
               standbyTeams: standbyTeams, onStandby: onStandby,
               chairsUsed: s.chairsUsed || 0, chairs: cap.chairs, bedsUsed: s.bedsUsed || 0, beds: cap.beds,
               organization: status === STATUS.OCCUPIED ? s.organization || '' : '', personnel: status === STATUS.OCCUPIED ? s.personnel || 0 : 0,
               until: status === STATUS.OCCUPIED ? s.until || '' : '', occupied: occupied, alerts: alerts };
    });
}
function notePullouts_(status) {
  const times = Object.keys(status).filter(function (k) { return status[k].status === STATUS.OCCUPIED && status[k].until instanceof Date; })
    .map(function (k) { return status[k].until.getTime(); });
  try { PropertiesService.getScriptProperties().setProperty('PULLOUT_TIMES', times.join(',')); } catch (e) { console.warn('Pull-out times not saved: ' + e); }
}
let TESTVOL_CACHE_ = null;
function testVolunteers_() {
  if (TESTVOL_CACHE_) return TESTVOL_CACHE_;
  TESTVOL_CACHE_ = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.TESTVOL);
  if (sh) rows_(sh).forEach(function (r) {
    const id = String(r['Test ID'] || '').trim().toUpperCase();
    if (!/^@TEST-\d+$/.test(id)) return;
    TESTVOL_CACHE_[id] = { id: id, name: String(r['Name'] || id), category: String(r['Category'] || ''),
      clearance: String(r['Clearance'] || ''), minor: String(r['Minor'] || 'No') === 'Yes' ? 'Yes' : 'No' };
  });
  return TESTVOL_CACHE_;
}
const BASE_KIND = { ONE: 'One Person', TEAM: 'Team', RUNNER: 'Runner' };
const BASE_IC = 'IC';
const BASE_LEAD = ' · Team Leader', BASE_MEMBER = ' · Member';
const BASE_ROLES_SEED = [
  ['IC', 'Incident Commander', 'One Person', 1, 'Yes'],
  ['LOG', 'Logistics', 'Team', 1, 'Yes'],
  ['COM', 'Communications', 'Team', 1, 'Yes'],
  ['R1', 'Runner 1', 'Runner', 2, 'Yes'],
  ['R2', 'Runner 2', 'Runner', 2, 'Yes']
];
function baseRolesAll_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(S.BASEROLES);
  const make = function (c, n, k, m, a) {
    c = String(c || '').trim().toUpperCase();
    return { code: c, name: String(n || c).trim(), kind: [BASE_KIND.TEAM, BASE_KIND.RUNNER].indexOf(k) !== -1 ? k : BASE_KIND.ONE,
             min: Math.max(1, +m || 1), active: c === BASE_IC || !/^(no|false)$/i.test(String(a)) };
  };
  const rows = sh ? rows_(sh).filter(function (r) { return String(r['Code'] || '').trim(); }) : [];
  if (!rows.length) return BASE_ROLES_SEED.map(function (r) { return make(r[0], r[1], r[2], r[3], r[4]); });
  return rows.map(function (r) { return make(r['Code'], r['Name'], r['Kind'], r['Minimum'], r['Active']); });
}
function baseRoles_() { return baseRolesAll_().filter(function (r) { return r.active; }); }
function needBaseRole_(code) {
  const c = String(code || '').trim().toUpperCase();
  const r = baseRoles_().filter(function (x) { return x.code === c; })[0];
  if (!r) throw new Error('That Base role no longer exists.');
  return r;
}
function baseHeld_(p) {
  if (!p || p.state !== STATE.DEPLOYED || p.place !== 'BASE') return null;
  const role = String(p.role || '');
  if (role.slice(-BASE_LEAD.length) === BASE_LEAD) return { name: role.slice(0, -BASE_LEAD.length), lead: true };
  if (role.slice(-BASE_MEMBER.length) === BASE_MEMBER) return { name: role.slice(0, -BASE_MEMBER.length), lead: false };
  return { name: role, lead: false };
}
function baseText_(role, lead) { return role.kind === BASE_KIND.TEAM ? role.name + (lead ? BASE_LEAD : BASE_MEMBER) : role.name; }
function baseHolders_(st, roleName) {
  return membersAt_(st, 'BASE', STATE.DEPLOYED).filter(function (p) { return !roleName || baseHeld_(p).name === roleName; });
}
function openRuns_(st) {
  if (st.openRuns) return st.openRuns;
  st.openRuns = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.RUNS);
  const tz = tz_();
  if (sh) rows_(sh).forEach(function (r) {
    const out = r['Out At'];
    if (!r['Run ID'] || !(out instanceof Date) || r['Back At'] || dayOf_(out, tz) !== st.ymd) return;
    st.openRuns[String(r['Runner'])] = { id: String(r['Run ID']), runner: String(r['Runner']), purpose: String(r['Purpose'] || ''), out: out };
  });
  return st.openRuns;
}
function baseInfo_(st) {
  const runs = openRuns_(st);
  return { baseRoles: baseRoles_(), mainIc: mainIc_(),
           runs: Object.keys(runs).filter(function (k) { return baseHolders_(st, k).length; }).map(function (k) { return runs[k]; }) };
}
function baseNames_(st) {
  const runs = openRuns_(st);
  const order = baseRoles_().map(function (r) { return r.name; });
  return baseHolders_(st).sort(function (a, b) {
    const x = baseHeld_(a), y = baseHeld_(b);
    return order.indexOf(x.name) - order.indexOf(y.name) || (y.lead ? 1 : 0) - (x.lead ? 1 : 0) || nameOf_(a.id).localeCompare(nameOf_(b.id));
  }).map(function (p) { return nameOf_(p.id) + ' (' + p.role + (runs[baseHeld_(p).name] ? ', on a run' : '') + ')'; });
}
function baseAlerts_(st) {
  const out = [];
  const anyone = Object.keys(st.people).some(function (k) { return st.people[k].state !== STATE.OUT; });
  baseRoles_().forEach(function (r) {
    const h = baseHolders_(st, r.name);
    if (r.code === BASE_IC && !h.length && anyone) out.push('No ' + r.name + ' yet');
    if (!h.length) return;
    if (r.kind !== BASE_KIND.ONE && h.length < r.min) out.push(r.name + ': ' + h.length + ' of at least ' + r.min);
    if (r.kind === BASE_KIND.TEAM && !h.some(function (p) { return baseHeld_(p).lead; })) out.push(r.name + ': no Team Leader yet');
  });
  return out;
}
function assignBase_(st, officer, d, device) {
  const role = needBaseRole_(d.role);
  const lead = role.kind === BASE_KIND.TEAM && d.lead === true;
  const ids = (d.ids && d.ids.length ? d.ids : [d.id]).map(function (x) { return String(x || '').trim().toUpperCase(); })
    .filter(function (x, i, a) { return a.indexOf(x) === i; });
  const people = ids.map(function (id) { return needPerson_(st, id); });
  const single = role.kind === BASE_KIND.ONE || lead;
  if (single && people.length > 1) throw new Error(role.name + (lead ? ' has one Team Leader' : ' is for one person') + '. Pick one.');
  people.forEach(function (p) {
    const has = baseHeld_(p);
    if (has && has.name !== role.name && !d.move) {
      throw new Error(nameOf_(p.id) + ' already has a Base role (' + has.name + '). A volunteer can hold only one: take them off it first.');
    }
  });
  const text = baseText_(role, lead);
  const batch = 'BR-' + Date.now();
  const rows = [];
  if (single) baseHolders_(st, role.name).forEach(function (p) {
    if (p.id === people[0].id || (lead && !baseHeld_(p).lead)) return;
    if (!d.replace) throw new Error(role.name + (lead ? ' Team Leader' : '') + ' is already ' + nameOf_(p.id) + '.');
    rows.push(lead ? [p, 'Move', 'BASE', baseText_(role, false), '', 'BASE', 'Base Role', batch]
                   : [p, 'Call Back', 'BASE', '', '', 'BASE', 'Base Role', batch]);
  });
  people.forEach(function (p) {
    if (baseHeld_(p) && p.role === text) return;
    rows.push([p, p.state === STATE.DEPLOYED ? 'Move' : 'Deploy', 'BASE', text, '', fromOf_(st, p), 'Base Role', batch]);
  });
  logDeploy_(rows, officer, device, d.opId);
  return { message: people.map(function (p) { return nameOf_(p.id); }).join(', ') + ': ' + text, warnings: [] };
}
function startRun_(st, officer, d, device) {
  const role = needBaseRole_(d.role);
  if (role.kind !== BASE_KIND.RUNNER) throw new Error(role.name + ' is not a runner.');
  const sh = sheet_(S.RUNS);
  const map = headerMap_(sh);
  const id = String(d.opId || 'RUN-' + Date.now());
  if (sh.getLastRow() > 1 && findRow_(sh, map['Run ID'], id) > 1) return { message: 'Already done (sent twice)', warnings: [] };
  const purpose = String(d.purpose || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!purpose) throw new Error('Type what the run is for.');
  const here = baseHolders_(st, role.name);
  if (here.length < role.min) throw new Error(role.name + ' needs at least ' + role.min + ' people to go on a run (now ' + here.length + ').');
  const runs = openRuns_(st);
  if (runs[role.name]) throw new Error(role.name + ' is already on a run (' + runs[role.name].purpose + ').');
  const now = actionTime_();
  const r = new Array(sh.getLastColumn()).fill('');
  const set = function (h, v) { if (map[h]) r[map[h] - 1] = v; };
  set('Run ID', id); set('Runner', role.name); set('Purpose', purpose.replace(/^[=+]/, "'$&")); set('Out At', now);
  set('Members', here.map(function (p) { return '• ' + nameOf_(p.id); }).join('\n'));
  set('Officer', officer); set('Device', device);
  appendRows_(sh, [r]);
  runs[role.name] = { id: id, runner: role.name, purpose: purpose, out: now };
  return { message: role.name + ' is on a run: ' + purpose, warnings: [] };
}
function endRun_(st, officer, d) {
  const role = needBaseRole_(d.role);
  const runs = openRuns_(st), run = runs[role.name];
  if (!run) return { message: role.name + ' is already back at Base', warnings: [] };
  closeRun_(run.id, officer);
  delete runs[role.name];
  return { message: role.name + ' is back at Base', warnings: [] };
}
function closeEmptyRuns_(st) {
  const sh = SpreadsheetApp.getActive().getSheetByName(S.RUNS);
  if (!sh) return false;
  const tz = tz_();
  const left = function (s) {
    return rows_(sh).filter(function (r) {
      if (!r['Run ID'] || !(r['Out At'] instanceof Date) || r['Back At']) return false;
      const day = dayOf_(r['Out At'], tz);
      return day < s.ymd || (day === s.ymd && !baseHolders_(s, String(r['Runner'])).length);
    });
  };
  if (!left(st).length) return false;
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(10000)) return false;
  try {
    const now = dayState_(st.ymd), list = left(now);
    list.forEach(function (r) {
      const day = dayOf_(r['Out At'], tz);
      let back = new Date();
      if (day < now.ymd) back = Utilities.parseDate(day + ' 23:59:00', tz, 'yyyy-MM-dd HH:mm:ss');
      else {
        const names = String(r['Members'] || '').split('\n').map(function (x) { return x.replace(/^•\s*/, '').trim(); }).filter(String);
        const outs = Object.keys(now.people).map(function (k) { return now.people[k]; })
          .filter(function (p) { return p.tout && p.tout > r['Out At'] && names.indexOf(nameOf_(p.id)) !== -1; }).map(function (p) { return p.tout.getTime(); });
        if (names.length && outs.length >= names.length) back = new Date(Math.max.apply(null, outs));
      }
      closeRun_(String(r['Run ID']), 'Tracker (automatic)', back);
    });
    return list.length > 0;
  } finally { unlock_(lock); }
}
function closeRun_(id, officer, back) {
  const sh = sheet_(S.RUNS), map = headerMap_(sh), row = findRow_(sh, map['Run ID'], id);
  if (row < 2) return;
  sh.getRange(row, map['Back At']).setValue(back || actionTime_());
  sh.getRange(row, map['Back Recorded By']).setValue(officer);
  forget_(sh);
}
function addBaseRole_(st, officer, d) {
  const name = String(d.name || '').replace(/[·•\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  if (!name) throw new Error('Type a name for the role.');
  const kind = [BASE_KIND.ONE, BASE_KIND.TEAM, BASE_KIND.RUNNER].indexOf(d.kind) !== -1 ? d.kind : '';
  if (!kind) throw new Error('Choose One Person, Team or Runner.');
  const min = kind === BASE_KIND.ONE ? 1 : Math.max(kind === BASE_KIND.RUNNER ? BUDDY_MIN : 1, Math.min(50, Math.round(+d.min) || 1));
  const sh = sheet_(S.BASEROLES);
  seedBaseRoles_(sh);
  const all = baseRolesAll_();
  const same = all.filter(function (r) { return r.name.toLowerCase() === name.toLowerCase(); })[0];
  if (same && same.active) throw new Error('There is already a Base role called ' + same.name + '.');
  const map = headerMap_(sh);
  if (same) {
    const row = findRow_(sh, map['Code'], same.code);
    sh.getRange(row, map['Kind']).setValue(kind);
    sh.getRange(row, map['Minimum']).setValue(min);
    sh.getRange(row, map['Active']).setValue('Yes');
    forget_(sh);
    return { message: same.name + ' brought back', warnings: [] };
  }
  const used = {};
  all.forEach(function (r) { used[r.code] = true; });
  const base = kind === BASE_KIND.RUNNER ? 'R' : name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'ROLE';
  let n = 1, code = kind === BASE_KIND.RUNNER ? 'R1' : base;
  while (used[code]) code = base + (++n);
  const r = new Array(sh.getLastColumn()).fill('');
  r[map['Code'] - 1] = code; r[map['Name'] - 1] = name.replace(/^[=+]/, "'$&"); r[map['Kind'] - 1] = kind;
  r[map['Minimum'] - 1] = min; r[map['Active'] - 1] = 'Yes';
  appendRows_(sh, [r]);
  return { message: name + ' added', warnings: [] };
}
function removeBaseRole_(st, officer, d, device) {
  const role = needBaseRole_(d.role);
  if (role.code === BASE_IC) throw new Error(role.name + ' can\'t be removed.');
  const sh = sheet_(S.BASEROLES);
  seedBaseRoles_(sh);
  const here = baseHolders_(st, role.name), batch = 'BR-' + Date.now();
  logDeploy_(here.map(function (p) { return [p, 'Call Back', 'BASE', '', '', 'BASE', 'Base Role Removed', batch]; }), officer, device, d.opId);
  const run = openRuns_(st)[role.name];
  if (run) { closeRun_(run.id, officer); delete st.openRuns[role.name]; }
  const map = headerMap_(sh);
  sh.getRange(findRow_(sh, map['Code'], role.code), map['Active']).setValue('No');
  forget_(sh);
  return { message: role.name + ' removed' + (here.length ? '; ' + here.length + ' back At Base' : ''), warnings: [] };
}
function mainIc_() { return getSetting_('Main Incident Commander').toUpperCase(); }
function fillMainIc_(st) {
  const id = mainIc_();
  const p = id && st.people[id];
  if (!p || p.state === STATE.OUT) return false;
  const mark = st.ymd + ' ' + id;
  if (getState_('Main IC filled') === mark) return false;
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(10000)) return false;
  try {
    resetStateCache_();
    if (getState_('Main IC filled') === mark) return false;
    const now = dayState_(st.ymd), me = now.people[id];
    if (!me || me.state === STATE.OUT) return false;
    let changed = false;
    if (me.state === STATE.BASE) {
      assignBase_(now, 'Tracker (automatic)', { role: BASE_IC, id: id, replace: true }, 'Automatic');
      changed = true;
    }
    setState_('Main IC filled', mark);
    return changed;
  } finally { unlock_(lock); }
}
function seedBaseRoles_(sh) {
  if (sh.getLastRow() < 2) appendRows_(sh, BASE_ROLES_SEED.map(function (r) { return r.slice(); }));
}
const SPARE_RE = /SLV\*\d+$/;
const WALKIN_ID_RE = /^@(\d{4}|TEST)-W[A-Z0-9]{2,8}-\d{1,5}$/;
const SPARE_TYPE = 'Spare ID';
const WALKIN_TYPES = { VOL: 'Walk-in Volunteer', DOC: 'Walk-in Doctor', MERGED: 'Walk-in (Merged)' };
const WALKIN_FIELDS = ['Family Name', 'First Name', 'Middle Initial', 'Suffix', 'Nickname', 'Type', 'Category', 'Mobile',
  'Under 18', 'Date of Birth', 'Professional Title', 'Occupation', 'Program', 'School', 'Address', 'City', 'Barangay',
  'Emergency Name', 'Emergency Relationship', 'Emergency Phone', 'Chronic Conditions', 'Physical Disabilities',
  'Allergies', 'Medication', 'Notes', 'Sex'];
const PHONE_HIDDEN = ['Address', 'Barangay'];
function isSpare_(id) { return SPARE_RE.test(String(id || '').toUpperCase()); }
let LINKS_CACHE_ = null;
function spareLinks_() {
  if (LINKS_CACHE_) return LINKS_CACHE_;
  const ss = SpreadsheetApp.getActive();
  const out = { byCard: {}, merged: {} };
  const sh = ss.getSheetByName(S.LINKS);
  if (sh) rows_(sh).forEach(function (r) {
    const card = String(r['Spare ID'] || r['Card'] || '').trim().toUpperCase();
    const start = r['Start'];
    if (!card || !(start instanceof Date)) return;
    (out.byCard[card] = out.byCard[card] || []).push({ holder: String(r['Holder ID'] || '').trim().toUpperCase(), start: start });
  });
  Object.keys(out.byCard).forEach(function (c) { out.byCard[c].sort(function (a, b) { return a.start - b.start; }); });
  const ids = ss.getSheetByName(S.IDS);
  if (ids) rows_(ids).forEach(function (r) {
    if (r['Type'] === WALKIN_TYPES.MERGED && r['Linked To']) {
      out.merged[String(r['ID']).trim().toUpperCase()] = String(r['Linked To']).trim().toUpperCase();
    }
  });
  LINKS_CACHE_ = out;
  return out;
}
function resetWalkinCaches_() {
  LINKS_CACHE_ = null;
  if (typeof NAMES_CACHE_ !== 'undefined') NAMES_CACHE_ = null;
  if (typeof ROSTER_CACHE_ !== 'undefined') ROSTER_CACHE_ = null;
}
function canonical_(id) {
  const m = spareLinks_().merged;
  let k = String(id || '').trim().toUpperCase(), n = 0;
  while (m[k] && n++ < 5) k = m[k];
  return k;
}
function holderOf_(id, t) {
  id = String(id || '').trim().toUpperCase();
  if (!isSpare_(id)) return canonical_(id);
  const ms = t instanceof Date ? t.getTime() : new Date(t).getTime();
  let h = '';
  (spareLinks_().byCard[id] || []).forEach(function (l) { if (l.start.getTime() <= ms + 1000) h = l.holder; });
  return h ? canonical_(h) : id;
}
function currentHolder_(card) {
  const list = spareLinks_().byCard[String(card || '').trim().toUpperCase()] || [];
  return list.length ? canonical_(list[list.length - 1].holder) : '';
}
function cardsOut_() {
  const tz = tz_(), now = new Date(), today = todayYmd_();
  const log = scanLog_(), map = log.map;
  const last = {}, groups = {};
  const col = { t: map['Scan Time'] - 1, id: map['Volunteer ID'] - 1, act: map['Action'] - 1, sid: map['Scan ID'] - 1 };
  const all = [];
  log.data.forEach(function (r, i) {
    const id = String(r[col.id] || '').trim().toUpperCase(), t = r[col.t];
    if (!id || !(t instanceof Date)) return;
    all.push({ i: i, t: t, id: id, action: String(r[col.act] || '') });
    if (isSpare_(id) && (!last[id] || t > last[id].t)) last[id] = { t: t, back: String(r[col.act] || '') === 'Return' };
  });
  const cards = Object.keys(last);
  if (!cards.length) return [];
  const want = {};
  cards.forEach(function (c) {
    const u = last[c];
    if (u.back) return;
    u.holder = holderOf_(c, u.t);
    u.day = Utilities.formatDate(u.t, tz, 'yyyy-MM-dd');
    if (u.day < today && currentHolder_(c) === u.holder) want[u.holder + '|' + u.day] = true;
  });
  all.forEach(function (s) {
    const h = holderOf_(s.id, s.t);
    if (!Object.keys(want).some(function (k) { return k.indexOf(h + '|') === 0; })) return;
    const k = h + '|' + dayOf_(s.t, tz);
    if (want[k]) (groups[k] = groups[k] || []).push({ i: s.i, t: s.t, action: s.action, card: isSpare_(s.id) ? s.id : '' });
  });
  return cards.filter(function (c) {
    const k = last[c].holder + '|' + last[c].day;
    if (!want[k]) return false;
    const tl = timeLine_(groups[k] || [], last[c].day, tz, now);
    last[c].since = tl.start;
    return tl.cardOut;
  }).map(function (c) { return { card: c, holder: last[c].holder, day: last[c].day, since: last[c].since }; });
}
function walkins_() {
  const out = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(S.WALKINS);
  if (sh) rows_(sh).forEach(function (r) {
    const id = String(r['Person ID'] || '').trim().toUpperCase();
    if (id) out[id] = r;
  });
  return out;
}
function walkinDisplay_(f) {
  let n = cleanName_(f['Family Name']) + ', ' + cleanName_(f['First Name']);
  if (f['Suffix']) n += ' ' + String(f['Suffix']).trim();
  if (f['Middle Initial']) n += ' ' + cleanMI_(f['Middle Initial']);
  return n;
}
function walkinMinor_(r) {
  const dob = toDate_(r['Date of Birth']);
  if (dob) {
    const first = toDate_(getSettingRaw_('First Duty Day')) || new Date();
    let age = first.getFullYear() - dob.getFullYear();
    if (first.getMonth() < dob.getMonth() || (first.getMonth() === dob.getMonth() && first.getDate() < dob.getDate())) age--;
    return age < 18 ? 'Yes' : 'No';
  }
  return /^(yes|true)$/i.test(String(r['Under 18'])) ? 'Yes' : 'No';
}
function validMobile_(v) {
  const p = cleanPhone_(v);
  return /^09\d{9}$/.test(p.main) ? p.main : '';
}
function dutyYearStr_() { return getSetting_('Duty Year') || String(new Date().getFullYear()); }
function addWalkin_(officer, w, device) {
  const id = String(w.id || '').trim().toUpperCase();
  if (!WALKIN_ID_RE.test(id)) throw new Error('Walk-in ID not accepted: ' + id);
  const all = walkins_();
  if (all[id]) return { id: canonical_(id), merged: !!all[id]['Merged Into'], same: true };
  const f = w.fields || {};
  const type = f['Type'] === 'Doctor' ? 'Doctor' : f['Type'] === 'Volunteer' ? 'Volunteer' : '';
  if (!type) throw new Error('Choose Volunteer or Doctor.');
  if (!cleanName_(f['Family Name']) || !cleanName_(f['First Name'])) throw new Error('Family name and first name are required.');
  const mobile = validMobile_(f['Mobile']);
  if (!mobile) throw new Error('A valid mobile number (09XXXXXXXXX) is required.');
  const category = type === 'Doctor' ? 'Doctor' : String(f['Category'] || '').trim();
  if (CATEGORIES.indexOf(category) === -1) throw new Error('Choose a category for the walk-in volunteer.');
  const c = w.consent || {};
  if (!(c.walkin === true && c.officer === true)) throw new Error('Both consent ticks are needed (walk-in and officer).');
  let keep = '';
  Object.keys(all).forEach(function (k) {
    if (!keep && !all[k]['Merged Into'] && validMobile_(all[k]['Mobile']) === mobile) keep = k;
  });
  const sh = sheet_(S.WALKINS);
  const map = headerMap_(sh);
  const row = new Array(sh.getLastColumn()).fill('');
  const set = function (h, v) { if (map[h]) row[map[h] - 1] = v; };
  WALKIN_FIELDS.forEach(function (h) { if (f[h] !== undefined && f[h] !== null) set(h, f[h]); });
  set('Person ID', id);
  set('Family Name', cleanName_(f['Family Name']));
  set('First Name', cleanName_(f['First Name']));
  set('Middle Initial', cleanMI_(f['Middle Initial']));
  set('Type', type);
  set('Category', category);
  set('Mobile', mobile);
  set('Under 18', /^(yes|true)$/i.test(String(f['Under 18'])) ? 'Yes' : 'No');
  set('Sex', cleanSex_(f['Sex']));
  if (f['Date of Birth']) set('Date of Birth', toDate_(f['Date of Birth']) || f['Date of Birth']);
  if (f['Emergency Phone']) set('Emergency Phone', validMobile_(f['Emergency Phone']) || String(f['Emergency Phone']));
  const disp = walkinDisplay_(Object.assign({}, f, { 'Middle Initial': cleanMI_(f['Middle Initial']) }));
  set('Display Name', disp);
  set('Consent Year', dutyYearStr_());
  set('Consent At', c.at ? new Date(c.at) : new Date());
  set('Consent Witness', officer);
  set('Notice Version', c.version || getSetting_('Privacy Notice Version'));
  set('Added By', device === TEST_DEVICE ? TEST_DEVICE : officer);
  set('Added At', w.at ? new Date(w.at) : new Date());
  set('Device', device);
  set('Merged Into', keep);
  if (map['Mobile']) sh.getRange(1, map['Mobile'], sh.getMaxRows(), 1).setNumberFormat('@');
  if (map['Emergency Phone']) sh.getRange(1, map['Emergency Phone'], sh.getMaxRows(), 1).setNumberFormat('@');
  appendRows_(sh, [row]);
  const ids = sheet_(S.IDS);
  const im = headerMap_(ids);
  const ir = new Array(ids.getLastColumn()).fill('');
  ir[im['ID'] - 1] = id;
  ir[im['Name'] - 1] = disp;
  ir[im['Category'] - 1] = category;
  ir[im['Type'] - 1] = keep ? WALKIN_TYPES.MERGED : (type === 'Doctor' ? WALKIN_TYPES.DOC : WALKIN_TYPES.VOL);
  ir[im['Issued'] - 1] = new Date();
  ir[im['Linked To'] - 1] = keep;
  appendRows_(ids, [ir]);
  resetWalkinCaches_();
  return { id: keep || id, merged: !!keep };
}
function updateWalkin_(officer, u, device) {
  const changeId = String(u.changeId || '');
  const log = sheet_(S.CHANGES);
  const lm = headerMap_(log);
  if (changeId && findRow_(log, lm['Change ID'], changeId) > 1) return { same: true };
  const id = canonical_(u.id);
  const sh = sheet_(S.WALKINS);
  const map = headerMap_(sh);
  const rowNo = findRow_(sh, map['Person ID'], id);
  if (rowNo < 2) throw new Error('Walk-in not found: ' + id);
  const rng = sh.getRange(rowNo, 1, 1, sh.getLastColumn());
  const row = rng.getValues()[0];
  const f = u.fields || {};
  const now = new Date();
  const changes = [];
  const fmt = function (v) { return v instanceof Date ? fmtDate_(v) : String(v === null || v === undefined ? '' : v); };
  WALKIN_FIELDS.forEach(function (h) {
    if (!(h in f) || !map[h]) return;
    let v = f[h];
    if (h === 'Mobile') { v = validMobile_(v); if (!v) throw new Error('A valid mobile number (09XXXXXXXXX) is required.'); }
    if (h === 'Family Name' || h === 'First Name') { v = cleanName_(v); if (!v) throw new Error(h + ' cannot be empty.'); }
    if (h === 'Middle Initial') v = cleanMI_(v);
    if (h === 'Type' && ['Volunteer', 'Doctor'].indexOf(v) === -1) throw new Error('Type must be Volunteer or Doctor.');
    if (h === 'Category' && CATEGORIES.indexOf(v) === -1) throw new Error('Unknown category: ' + v);
    if (h === 'Date of Birth' && v) v = toDate_(v) || v;
    if (h === 'Under 18') v = /^(yes|true)$/i.test(String(v)) ? 'Yes' : 'No';
    if (h === 'Sex') v = cleanSex_(v);
    const old = row[map[h] - 1];
    if (fmt(old) === fmt(v)) return;
    row[map[h] - 1] = v;
    changes.push([h, fmt(old), fmt(v)]);
  });
  if (row[map['Type'] - 1] === 'Doctor') row[map['Category'] - 1] = 'Doctor';
  const c = u.consent;
  if (c && c.walkin === true && c.officer === true) {
    changes.push(['Consent', fmt(row[map['Consent Year'] - 1]), dutyYearStr_()]);
    row[map['Consent Year'] - 1] = dutyYearStr_();
    row[map['Consent At'] - 1] = c.at ? new Date(c.at) : now;
    row[map['Consent Witness'] - 1] = officer;
    row[map['Notice Version'] - 1] = c.version || getSetting_('Privacy Notice Version');
  }
  if (!changes.length) return { changed: 0 };
  const obj = {};
  Object.keys(map).forEach(function (h) { obj[h] = row[map[h] - 1]; });
  row[map['Display Name'] - 1] = walkinDisplay_(obj);
  row[map['Updated By'] - 1] = device === TEST_DEVICE ? TEST_DEVICE : officer;
  row[map['Updated At'] - 1] = now;
  rng.setValues([row]);
  forget_(sh);
  const ids = sheet_(S.IDS);
  const im = headerMap_(ids);
  const ir = findRow_(ids, im['ID'], id);
  if (ir > 1) {
    ids.getRange(ir, im['Name']).setValue(row[map['Display Name'] - 1]);
    ids.getRange(ir, im['Category']).setValue(row[map['Category'] - 1]);
    ids.getRange(ir, im['Type']).setValue(row[map['Type'] - 1] === 'Doctor' ? WALKIN_TYPES.DOC : WALKIN_TYPES.VOL);
    forget_(ids);
  }
  appendRows_(log, changes.map(function (x, i) {
    const r = new Array(log.getLastColumn()).fill('');
    r[lm['Change ID'] - 1] = i === 0 ? changeId : changeId + '-' + i;
    r[lm['When'] - 1] = now;
    r[lm['Person ID'] - 1] = id;
    r[lm['Name'] - 1] = row[map['Display Name'] - 1];
    r[lm['Field'] - 1] = x[0];
    r[lm['Old Value'] - 1] = PHONE_HIDDEN.indexOf(x[0]) !== -1 && x[1] ? '(hidden)' : x[1];
    r[lm['New Value'] - 1] = PHONE_HIDDEN.indexOf(x[0]) !== -1 && x[2] ? '(hidden)' : x[2];
    r[lm['Officer'] - 1] = device === TEST_DEVICE ? TEST_DEVICE : officer;
    r[lm['Device'] - 1] = device;
    return r;
  }));
  resetWalkinCaches_();
  return { changed: changes.length };
}
function addLink_(officer, l, device) {
  const linkId = String(l.linkId || '');
  if (!linkId) throw new Error('A link needs its own ID.');
  const sh = sheet_(S.LINKS);
  const map = headerMap_(sh);
  if (findRow_(sh, map['Link ID'], linkId) > 1) return { same: true };
  const card = String(l.card || '').trim().toUpperCase();
  if (!isSpare_(card)) throw new Error(card + ' is not a Spare ID.');
  const holder = canonical_(l.holder);
  const known = {};
  const ids = SpreadsheetApp.getActive().getSheetByName(S.IDS);
  if (ids) rows_(ids).forEach(function (r) { known[String(r['ID']).trim().toUpperCase()] = r['Type']; });
  if (known[card] !== SPARE_TYPE) throw new Error(card + ' is not on the IDs tab as a Spare ID.');
  if (!holder || isSpare_(holder) || (!known[holder] && !/^@TEST-/.test(holder))) throw new Error('Unknown person for the Spare ID: ' + holder);
  const start = new Date(l.start);
  if (isNaN(start)) throw new Error('The link needs the time of its first scan.');
  const r = new Array(sh.getLastColumn()).fill('');
  r[map['Link ID'] - 1] = linkId;
  r[map['Spare ID'] - 1] = card;
  r[map['Holder ID'] - 1] = holder;
  r[map['Holder Name'] - 1] = nameOf_(holder);
  r[map['Start'] - 1] = start;
  r[map['Linked By'] - 1] = device === TEST_DEVICE ? TEST_DEVICE : officer;
  r[map['Device'] - 1] = device;
  r[map['Received'] - 1] = new Date();
  appendRows_(sh, [r]);
  resetWalkinCaches_();
  return { card: card, holder: holder };
}
function phoneFields_(r) {
  return {
    minor: r['Minor'] || '', sex: r['Sex'] || '', mobile: String(r['Phone'] || r['Mobile'] || ''),
    allergies: r['Allergies'] || '', conditions: r['Chronic Conditions'] || '', disabilities: r['Physical Disabilities'] || '',
    medication: r['Medication'] || '', emergencyName: r['Emergency Name'] || '',
    emergencyRelationship: r['Emergency Relationship'] || '', emergencyPhone: String(r['Emergency Phone'] || '')
  };
}
function walkinFieldsForPhone_(r) {
  const out = {};
  WALKIN_FIELDS.forEach(function (h) {
    if (PHONE_HIDDEN.indexOf(h) !== -1) return;
    const v = r[h];
    out[h] = v instanceof Date ? fmtDate_(v) : (v === undefined ? '' : v);
  });
  out['Consent Year'] = String(r['Consent Year'] || '');
  out['Address on File'] = r['Address'] ? 'Yes' : 'No';
  return out;
}
function phoneData_() {
  const roster = rosterById_();
  const day = onDutyData_();
  const data = {
    version: RELEASE.version,
    dutyYear: dutyYearStr_(),
    noticeVersion: getSetting_('Privacy Notice Version'),
    categories: CATEGORIES,
    roster: Object.keys(roster).map(function (k) { return roster[k]; }),
    date: day.date,
    people: day.people.map(function (p) { return { id: p.id, state: p.state, timeIn: p.timeIn, timeOut: p.timeOut, from: p.from, stints: p.stints }; }),
    rules: { repeatMinutes: SCAN_RULES.repeatMinutes, midShiftMinutes: SCAN_RULES.midShiftMinutes,
             flagMode: getSetting_('Flag Mode'), unclearedMode: getSetting_('Uncleared Mode') },
    lastDutyDay: (dutyDays_(tz_()).filter(function (d) { return !d.test; }).pop() || {}).ymd || ''
  };
  data.rev = hash_(data);
  return data;
}
let ROSTER_CACHE_ = null;
function rosterById_() {
  if (ROSTER_CACHE_) return ROSTER_CACHE_;
  const byEmail = {};
  const ct = SpreadsheetApp.getActive().getSheetByName(S.CLEAN);
  if (ct) rows_(ct).forEach(function (r) { byEmail[lc_(r['Email'])] = r; });
  const walk = walkins_();
  ROSTER_CACHE_ = {};
  const ids = SpreadsheetApp.getActive().getSheetByName(S.IDS);
  const usable = parseInt(getSetting_('Usable Spare IDs'), 10) || 0;
  if (ids) rows_(ids).forEach(function (r) {
    const id = String(r['ID'] || '').toUpperCase();
    const type = String(r['Type'] || '');
    if (!id || type === WALKIN_TYPES.MERGED) return;
    if (type === SPARE_TYPE) {
      const num = +((id.match(/(\d+)$/) || [])[1] || 0);
      ROSTER_CACHE_[id] = { id: id, name: 'Spare ID', type: SPARE_TYPE, holder: currentHolder_(id),
        lost: r['Card Status'] === 'Lost', usable: r['Card Status'] !== 'Lost' && (!usable || num <= usable) };
      return;
    }
    if (type === WALKIN_TYPES.VOL || type === WALKIN_TYPES.DOC) {
      const w = walk[id] || {};
      ROSTER_CACHE_[id] = Object.assign({ id: id, name: String(r['Name'] || id), category: String(r['Category'] || ''), type: type,
        clearance: type === WALKIN_TYPES.DOC ? 'Cleared (Doctor)' : 'Cleared (Walk-in)', reason: '', membership: '',
        nickname: w['Nickname'] || '', walkin: walkinFieldsForPhone_(w) }, phoneFields_(w), { minor: walkinMinor_(w) });
      return;
    }
    const c = byEmail[lc_(r['Email'])] || {};
    ROSTER_CACHE_[id] = Object.assign({ id: id, name: nameOf_(id), category: c['Category'] || r['Category'] || '', type: type,
      clearance: c['Clearance'] || (type === 'Doctor Card (Blank)' ? 'Cleared (Doctor)' : ''),
      reason: c['Clearance Reason'] || '', membership: c['Membership'] || '', nickname: c['Nickname'] || '' }, phoneFields_(c));
  });
  const tv = testVolunteers_();
  Object.keys(tv).forEach(function (id) {
    if (ROSTER_CACHE_[id]) return;
    ROSTER_CACHE_[id] = Object.assign({ type: 'Test Volunteer', reason: '', membership: '', nickname: '', mobile: '',
      allergies: 'TEST', conditions: 'TEST', disabilities: '', medication: '', emergencyName: 'TEST contact',
      emergencyRelationship: '', emergencyPhone: '' }, tv[id]);
  });
  return ROSTER_CACHE_;
}
function bootstrap_() {
  const tz = tz_();
  const layouts = {};
  const ls = SpreadsheetApp.getActive().getSheetByName(S.LAYOUTS);
  if (ls) rows_(ls).forEach(function (r) {
    if (!r['Layout']) return;
    (layouts[r['Layout']] = layouts[r['Layout']] || { mapVersion: r['Map Version'], pins: [] })
      .pins.push({ code: r['Code'], x: r['X'], y: r['Y'], level: r['Level'] || 'Ground', chairs: capNum_(r['Chairs']), beds: capNum_(r['Beds']) });
  });
  const marks = markups_();
  Object.keys(marks).forEach(function (name) {
    (layouts[name] = layouts[name] || { mapVersion: '', pins: [] }).markups = marks[name];
  });
  const roster = rosterById_();
  return Object.assign(onDutyData_(), {
    version: RELEASE.version,
    roster: Object.keys(roster).map(function (k) { return roster[k]; }),
    places: places_(),
    layouts: layouts,
    dutyDays: dutyDays_(tz),
    rules: { repeatMinutes: SCAN_RULES.repeatMinutes, midShiftMinutes: SCAN_RULES.midShiftMinutes,
             flagMode: getSetting_('Flag Mode'), unclearedMode: getSetting_('Uncleared Mode') }
  });
}
function onDutyData_(stIn) {
  const st = stIn || dayState_();
  return Object.assign(baseInfo_(st), {
    date: st.ymd,
    serverTime: new Date(),
    lastJob: lastJob_(),
    people: Object.keys(st.people).map(function (k) {
      const p = st.people[k];
      return { id: p.id, name: nameOf_(p.id), state: p.state, place: p.place, role: p.role, team: p.team, teamRole: p.teamRole || '',
               timeIn: p.tin, timeOut: p.tout || '', from: p.from, stints: p.stints.length > 1 ? p.stints : undefined, since: p.since };
    }),
    teams: Object.keys(st.teams).map(function (k) { return st.teams[k]; }).filter(function (t) { return !t.removed; })
      .map(function (t) { return { id: t.id, place: t.place, letter: t.letter, label: t.label }; }),
    status: Object.keys(st.places).map(function (code) {
      const s = st.status[code] || {};
      return Object.assign({ code: code, status: statusOf_(st, code) }, s, { status: statusOf_(st, code) });
    }),
    board: boardInfo_(st),
    cardsOut: cardsOut_().map(function (c) {
      const p = rosterById_()[c.holder] || {};
      return { card: c.card, holder: c.holder, name: p.name || nameOf_(c.holder), mobile: p.mobile || '', day: c.day, since: c.since };
    })
  });
}
function lastJob_() {
  const v = getState_('Job last run');
  return v ? new Date(v) : '';
}
function isNone_(s, withNo) {
  const n = String(s === null || s === undefined ? '' : s).toLowerCase().replace(/[\s.\/\\\-_]/g, '');
  const none = ['', 'na', 'none', 'non', 'nil', 'null', 'nothing', 'notapplicable', 'wala', 'nan'];
  return none.indexOf(n) !== -1 || (withNo && n === 'no');
}
function cleanName_(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (!s || isNone_(s)) return '';
  if (s === s.toUpperCase() || s === s.toLowerCase()) {
    s = s.toLowerCase().replace(/(^|[\s\-'’.(])([a-zñ])/g, function (m, p, c) { return p + c.toUpperCase(); });
  }
  return s;
}
function cleanMI_(s) {
  s = String(s || '').trim();
  if (isNone_(s)) return '';
  const m = s.match(/[A-Za-zÑñ]/);
  return m ? m[0].toUpperCase() + '.' : '';
}
function cleanSex_(s) {
  const n = String(s || '').trim().toLowerCase();
  return n === 'm' || n === 'male' ? 'Male' : n === 'f' || n === 'female' ? 'Female' : '';
}
function cleanPhone_(s) {
  const typed = String(s === null || s === undefined ? '' : s).trim();
  if (isNone_(typed)) return { main: '', alt: '', check: typed ? 'given as "' + typed + '"' : 'missing' };
  const one = function (d) {
    d = String(d).replace(/\D/g, '');
    if (/^639\d{9}$/.test(d)) d = '0' + d.slice(2);
    else if (/^9\d{9}$/.test(d)) d = '0' + d;
    return /^09\d{9}$/.test(d) ? d : null;
  };
  const all = typed.replace(/\D/g, '');
  const whole = one(all);
  if (whole) return { main: whole, alt: '', check: '' };
  let nums = typed.split(/[\/,;|&]|\band\b|\bor\b/i).map(one).filter(Boolean);
  if (nums.length < 2 && all.length === 22) nums = [one(all.slice(0, 11)), one(all.slice(11))].filter(Boolean);
  if (nums.length < 2 && all.length === 24) nums = [one(all.slice(0, 12)), one(all.slice(12))].filter(Boolean);
  if (nums.length) return { main: nums[0], alt: nums[1] || '', check: nums.length === 1 && all.length > 12 ? 'only part of it could be read' : '' };
  return { main: typed, alt: '', check: 'can\'t be fixed' };
}
// ================= Tester's own part: events in, pictures out =================
let results = {}, roster = [];
const SPARES = 15;
const fresh = () => {                                               // every event starts with empty memory, as each run in Google does
  Object.keys(ROWS_CACHE_).forEach((k) => delete ROWS_CACHE_[k]); Object.keys(DAY_OF_).forEach((k) => delete DAY_OF_[k]);
  STATE_CACHE_ = null; SETTINGS_CACHE_ = null; TZ_CACHE_ = null; SCANS_CACHE_ = null; LINKS_CACHE_ = null; NAMES_CACHE_ = null;
  ROSTER_CACHE_ = null; TESTVOL_CACHE_ = null; BATCH_ = null; MIG011_ = false; MIG012_ = false;
};
// The locked preset (tools/preset.json): the places, pins and markups Fritz plotted in the spreadsheet version. It is put in fresh every
// time the day is worked out and can't be saved over, so it never disappears. An edited copy is saved as a new layout.
const PRESET = {"about":"The locked preset: places, pins and markups that Fritz plotted in Edit Mode in the spreadsheet version. Copied from the live tracker on 26 Dec 2026 (Stations, Layouts, Markups). Never edit it in an app: edits are saved as a new layout.","name":"Basilica Station Assignments","mapVersion":"1.1","savedAt":"2026-12-22","places":[{"code":"BASE","name":"Base","label":"BASE","type":"Base","roles":[],"max":"","chairs":"","beds":"","min":"","description":""},{"code":"S1","name":"Station 1","label":"S1","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":8,"beds":2,"min":5,"description":""},{"code":"S2","name":"Station 2","label":"S2","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":""},{"code":"S3","name":"Station 3","label":"S3","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":""},{"code":"S4","name":"Station 4","label":"S4","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":""},{"code":"S5","name":"Station 5","label":"S5","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":""},{"code":"S6","name":"Station 6","label":"S6","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":"Garden Station"},{"code":"S7","name":"Station 7","label":"S7","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":"Garage Station"},{"code":"S8","name":"Station 8","label":"S8","type":"Station","roles":["Team Leader","Assistant Team Leader"],"max":"","chairs":"","beds":"","min":3,"description":""},{"code":"CA","name":"Center Aisle","label":"CA","type":"Position","roles":["Team Leader"],"max":8,"chairs":"","beds":"","min":6,"description":""},{"code":"SP1","name":"Spotter 1","label":"SP1","type":"Position","roles":[],"max":3,"chairs":"","beds":"","min":2,"description":""},{"code":"SP2","name":"Spotter 2","label":"SP2","type":"Position","roles":[],"max":3,"chairs":"","beds":"","min":2,"description":""},{"code":"SP3","name":"Spotter 3","label":"SP3","type":"Position","roles":[],"max":3,"chairs":"","beds":"","min":2,"description":""},{"code":"SP4","name":"Spotter 4","label":"SP4","type":"Position","roles":[],"max":3,"chairs":"","beds":"","min":2,"description":""},{"code":"PM","name":"Porta Mayor","label":"PM","type":"Position","roles":[],"max":6,"chairs":"","beds":"","min":2,"description":""},{"code":"RV1","name":"Roving 1","label":"Rv1","type":"Position","roles":[],"max":3,"chairs":"","beds":"","min":2,"description":""}],"pins":[{"code":"BASE","x":510.6,"y":425.1,"level":"Under"},{"code":"S1","x":225.5,"y":313.1,"level":"Under"},{"code":"S5","x":223.8,"y":437.6,"level":"Ground"},{"code":"S6","x":373.8,"y":503.3,"level":"Ground"},{"code":"S7","x":289.8,"y":133.9,"level":"Under"},{"code":"S3","x":235.9,"y":157.8,"level":"Upper"},{"code":"S4","x":328.1,"y":157.4,"level":"Upper"},{"code":"S2","x":434.7,"y":405,"level":"Under"},{"code":"S8","x":198,"y":608.6,"level":"Ground"},{"code":"CA","x":280.5,"y":298.7,"level":"Ground"},{"code":"PM","x":283.3,"y":381.3,"level":"Ground"},{"code":"SP1","x":237.4,"y":332.6,"level":"Upper"},{"code":"SP2","x":321.6,"y":331.1,"level":"Upper"},{"code":"SP3","x":235.5,"y":172.9,"level":"Upper"},{"code":"SP4","x":323.4,"y":171.3,"level":"Upper"},{"code":"RV1","x":369.4,"y":292.4,"level":"Ground"}],"markups":[{"id":"mmxnxhme70kpqh","t":"rect","c":"#6b7280","s":1,"x":242.1,"y":194.2,"bw":29.7,"bh":58.2,"text":"Q3"},{"id":"mmxnxi9a8sumcw","t":"rect","c":"#ffffff","s":1,"x":243.4,"y":198.1,"bw":12.2,"bh":17.1,"text":"S3"},{"id":"mmxnxj13d5uzt6","t":"rect","c":"#ffffff","s":1,"x":258,"y":198.3,"bw":12.2,"bh":17.1,"text":"S4"},{"id":"mmxnxnfz7eh2wu","t":"rect","c":"#ffffff","s":1,"x":243.9,"y":231.8,"bw":12.2,"bh":17.1,"text":"S1"},{"id":"mmxnxnluvf5slx","t":"rect","c":"#ffffff","s":1,"x":257.9,"y":231.9,"bw":12.2,"bh":17.1,"text":"S2"},{"id":"mmxnxo4da72vr6","t":"rect","c":"#6b7280","s":1,"x":287.6,"y":193.9,"bw":29.7,"bh":58.2,"text":"Q4"},{"id":"mmxnxo4da8gcu1","t":"rect","c":"#ffffff","s":1,"x":288.9,"y":197.8,"bw":12.2,"bh":17.1,"text":"S3"},{"id":"mmxnxo4da1b3fn","t":"rect","c":"#ffffff","s":1,"x":303.5,"y":198,"bw":12.2,"bh":17.1,"text":"S4"},{"id":"mmxnxo4da1p8kr","t":"rect","c":"#ffffff","s":1,"x":289.4,"y":231.5,"bw":12.2,"bh":17.1,"text":"S1"},{"id":"mmxnxo4dav9yxj","t":"rect","c":"#ffffff","s":1,"x":303.4,"y":231.6,"bw":12.2,"bh":17.1,"text":"S2"},{"id":"mmxnxo7dami6n9","t":"rect","c":"#6b7280","s":1,"x":242.5,"y":279.3,"bw":29.7,"bh":58.2,"text":"Q1"},{"id":"mmxnxo7da6bvba","t":"rect","c":"#ffffff","s":1,"x":243.8,"y":283.2,"bw":12.2,"bh":17.1,"text":"S3"},{"id":"mmxnxo7daceue1","t":"rect","c":"#ffffff","s":1,"x":258.4,"y":283.4,"bw":12.2,"bh":17.1,"text":"S4"},{"id":"mmxnxo7daa1a95","t":"rect","c":"#ffffff","s":1,"x":244.3,"y":316.9,"bw":12.2,"bh":17.1,"text":"S1"},{"id":"mmxnxo7da5h9hl","t":"rect","c":"#ffffff","s":1,"x":258.3,"y":317,"bw":12.2,"bh":17.1,"text":"S2"},{"id":"mmxnxo9tsmp1g2","t":"rect","c":"#6b7280","s":1,"x":287.4,"y":278.7,"bw":29.7,"bh":58.2,"text":"Q2"},{"id":"mmxnxo9tsap68x","t":"rect","c":"#ffffff","s":1,"x":288.7,"y":282.6,"bw":12.2,"bh":17.1,"text":"S3"},{"id":"mmxnxo9tsl246q","t":"rect","c":"#ffffff","s":1,"x":303.3,"y":282.8,"bw":12.2,"bh":17.1,"text":"S4"},{"id":"mmxnxo9tsyj4ae","t":"rect","c":"#ffffff","s":1,"x":289.2,"y":316.3,"bw":12.2,"bh":17.1,"text":"S1"},{"id":"mmxnxo9tsic88k","t":"rect","c":"#ffffff","s":1,"x":303.2,"y":316.4,"bw":12.2,"bh":17.1,"text":"S2"}]};
const samePreset = (n) => String(n || '').replace(/\s+/g, ' ').trim().toLowerCase() === PRESET.name.toLowerCase();
const placeRow = (p) => [p.code, p.name, p.label, p.type, p.roles.map((x) => '• ' + x).join('\n'), p.max, p.chairs, p.beds, true, p.min, p.description];
function putPreset() {
  const when = Utilities.parseDate(PRESET.savedAt), base = 'Day · 2026-12-26';                // the day copy is what each day starts from until pins are saved for a day
  [PRESET.name, base].forEach((n) => {
    PRESET.pins.forEach((p) => TABS.Layouts.g.push([n, p.code, p.x, p.y, PRESET.mapVersion, 'Preset', when, p.level, '', '']));
    TABS.Markups.g.push([n, 1, JSON.stringify(PRESET.markups), 'Preset', when]);
  });
}
/** A picture of the day saved by a version before 1.9 has no preset: put it in, and keep pins that were saved for that day. */
function keepPreset() {
  const L = TABS.Layouts, M = TABS.Markups, P = TABS.Stations, base = 'Day · 2026-12-26';
  if (L.g.some((r, i) => i && samePreset(r[0]))) return;
  const old = [L, M].map((t) => t.g.filter((r, i) => i && r[0] === base)), own = old[0].length > 0;
  putPreset();
  if (own) [L, M].forEach((t, i) => { t.g = t.g.filter((r) => r[0] !== base).concat(old[i]); });
  PRESET.places.forEach((p) => { const i = P.g.findIndex((r, k) => k && String(r[0]).toUpperCase() === p.code); if (i > 0) P.g[i] = placeRow(p); else P.g.push(placeRow(p)); });
}
/** Why a change is refused because of the preset ('' = allowed). */
function presetBlock(action, d) {
  if (action === 'saveLayout' && samePreset(d.layout)) return 'The preset "' + PRESET.name + '" is locked. Save your changes as a new layout with another name.';
  const p = action === 'removePlace' && PRESET.places.find((x) => x.code === String(d.code || '').toUpperCase());
  return p ? p.name + ' is part of the locked preset, so it can\'t be removed. You can take its pin off a day\'s map.' : '';
}
const DAY_ACTIONS = BATCH_KINDS.concat(['sameAsYesterday']);
const SETUP_ACTIONS = ['saveLayout', 'savePlace', 'removePlace', 'addBaseRole', 'removeBaseRole'];

function reset(people, settings) {
  roster = people || []; results = {};
  Object.keys(TABS).forEach((k) => delete TABS[k]); Object.keys(PROPS).forEach((k) => delete PROPS[k]);
  Object.keys(HEADERS).forEach((n) => { TABS[n] = new Tab(n); TABS[n].g[0] = HEADERS[n].slice(); });
  TABS[S.STATE] = new Tab(S.STATE);
  TABS[S.TESTVOL] = new Tab(S.TESTVOL);
  TABS[S.TESTVOL].g[0] = ['Test ID', 'Name', 'Category', 'Clearance', 'Minor'];
  roster.forEach((p) => TABS[S.TESTVOL].g.push([p.id, p.name, p.cat, p.clear, p.minor ? 'Yes' : 'No']));
  Object.entries(Object.assign({ 'Duty Year': '2027', 'Flag Mode': 'WARN', 'Uncleared Mode': 'WARN', 'Time Zone': 'Asia/Manila', 'Usable Spare IDs': '', 'Main Incident Commander': '' }, settings || {}))
    .forEach((x) => TABS.Settings.g.push(x));
  PRESET.places.forEach((p) => TABS.Stations.g.push(placeRow(p)));
  putPreset();
  BASE_ROLES_SEED.forEach((r) => TABS['Base Roles'].g.push(r.slice()));
  for (let i = 1; i <= SPARES; i++) TABS.IDs.g.push(['@TEST-SLV*' + String(i).padStart(3, '0'), 'Spare ID', '', '', SPARE_TYPE, '', '', '', '']);
  fresh();
  ['Renamed v0.11', 'Stations v0.12'].forEach((k) => setState_(k, 'yes'));
}

/** Every date counts as a duty day here, so a test can be held on any day. */
function dutyDays_() {
  const t = todayYmd_(), base = Utilities.parseDate(t).getTime();
  return [-1, 0, 1].map((k) => { const d = new Date(base + k * 86400000); return { ymd: Utilities.formatDate(d, '', 'yyyy-MM-dd'), label: Utilities.formatDate(d, '', 'EEE d MMM'), test: true, title: 'TEST · ' + Utilities.formatDate(d, '', 'EEE d MMM') }; });
}

/**
 * Applies one event. ev = { id, kind: 'scan' | 'link' | 'op', day, at, srv (ms), by, device, ...}. An event with an ID already used is ignored.
 * Events must come in the order the server received them. A refused action changes nothing; its reason is kept in results.
 */
function apply(ev) {
  if (results[ev.id]) return results[ev.id];
  fresh();
  CLOCK = ev.srv;
  if (/^\d{4}-/.test(ev.day || '') && ev.kind === 'op') {           // an action belongs to its own day, even if it reaches the server after midnight
    const start = Utilities.parseDate(ev.day).getTime(); CLOCK = Math.min(Math.max(CLOCK, start), start + 86399000);
  }
  let r;
  try {
    if (ev.kind === 'scan') {
      r = recordScans_([{ scanId: ev.id, time: ev.at, id: ev.vid, officer: ev.by, device: ev.device, source: ev.source || 'Phone', action: scanAction_(ev.action), note: ev.note }]);
      after(); r = { ok: true, message: 'Recorded' };
    } else if (ev.kind === 'link') {
      r = Object.assign({ ok: true }, addLink_(ev.by, { linkId: ev.id, card: ev.card, holder: ev.holder, start: ev.at }, ev.device)); after();
    } else if (ev.kind === 'walkin') {
      r = Object.assign({ ok: true }, addWalkin_(ev.by, { id: ev.pid, fields: ev.fields, consent: ev.consent, at: ev.at }, ev.device));
    } else if (ev.kind === 'update') {
      r = Object.assign({ ok: true }, updateWalkin_(ev.by, { id: ev.pid, changeId: ev.id, fields: ev.fields, consent: ev.consent }, ev.device));
    } else {
      const d = Object.assign({}, ev.data, { opId: ev.id });
      if (SETUP_ACTIONS.indexOf(ev.action) === -1 && DAY_ACTIONS.indexOf(ev.action) === -1) throw new Error('Unknown request: ' + ev.action);
      const locked = presetBlock(ev.action, d); if (locked) throw new Error(locked);
      if (ev.action === 'sameAsYesterday' && ev.prev) {              // the earlier day's statuses travel with the event
        const sh = TABS[S.STATUS], m = headerMap_(sh);
        ev.prev.codes.forEach((c) => { const row = new Array(sh.getLastColumn()).fill(''); row[m['Date'] - 1] = ev.prev.day; row[m['Code'] - 1] = c; row[m['Status'] - 1] = STATUS.ACTIVE; appendRows_(sh, [row]); });
      }
      const st = dayState_();
      BATCH_ = { st: st, at: ev.at };
      try { r = Object.assign({ ok: true }, ACTIONS[ev.action](st, ev.by, d, ev.device)); } finally { BATCH_ = null; }
      after();
    }
  } catch (e) { r = { ok: false, error: e.message }; }
  results[ev.id] = r;
  return r;
}
/** What the tracker also does each time On Duty Now is rebuilt. */
function after() {
  fresh();
  if (mainIc_()) fillMainIc_(dayState_());
  const runs = TABS[S.RUNS];
  if (runs.getLastRow() > 1 && rows_(runs).some((r) => r['Run ID'] && !r['Back At'])) { fresh(); closeEmptyRuns_(dayState_()); }
}
const at = (now, fn) => { fresh(); CLOCK = now; const v = JSON.parse(JSON.stringify(fn())); fresh(); return v; };
/** Hours per volunteer on one day: { id: { tin, tout, auto, hours, stints, card } }. */
function times(day) {
  const t = timesForDay_(day, tz_()), out = {};
  Object.keys(t).forEach((id) => { const x = t[id]; if (x.tin && !isSpare_(id)) out[id] = { name: nameOf_(id), tin: x.tin, tout: x.tout, auto: x.auto, hours: Math.round(hoursOn_(x) * 100) / 100, stints: x.stints, card: x.cardOut }; });
  return out;
}
/** The whole state as plain values, and back. The volunteers' list is left out: every device has it already. */
const box = (v) => v instanceof RealDate ? { d: v.getTime() } : v === undefined ? '' : v, unbox = (v) => v !== null && typeof v === 'object' ? new Date(v.d) : v;
const SKIP = [S.TESTVOL, S.SETTINGS];
function save() { const t = {}; Object.keys(TABS).forEach((n) => { if (SKIP.indexOf(n) === -1) t[n] = Array.from(TABS[n].g, (r) => (r || []).map(box)); }); return { t, p: Object.assign({}, PROPS), r: Object.fromEntries(Object.entries(results).map(([k, x]) => [k, x.ok ? 1 : x.error])) }; }
function load(x) {
  Object.keys(x.t).forEach((n) => { TABS[n] = new Tab(n); TABS[n].g = x.t[n].map((r) => r.map(unbox)); }); Object.assign(PROPS, x.p);
  results = Object.fromEntries(Object.entries(x.r).map(([k, y]) => [k, y === 1 ? { ok: true, message: 'Already recorded', warnings: [] } : { ok: false, error: y }])); keepPreset(); fresh();
}
return {
  reset, apply, save, load,
  scans: (now) => at(now, () => { const log = scanLog_(), m = log.map, day = todayYmd_(); return log.data.filter((r) => r[m['Scan Time'] - 1] instanceof RealDate && dayOf_(r[m['Scan Time'] - 1], tz_()) === day)
    .map((r) => ({ vid: String(r[m['Volunteer ID'] - 1]), at: r[m['Scan Time'] - 1], action: r[m['Action'] - 1], device: r[m['Device'] - 1], srv: r[m['Received'] - 1] })); }), results: () => results,
  phone: (now) => at(now, phoneData_), laptop: (now) => at(now, bootstrap_), today: (now) => at(now, () => onDutyData_()),
  times: (now, day) => at(now, () => times(day)),
  scanResults: (now, day) => at(now, () => { const o = {}; const log = scanLog_(), m = log.map, g = {};
    log.data.forEach((r, i) => { const t = r[m['Scan Time'] - 1]; if (dayOf_(t, tz_()) !== day) return; const c = String(r[m['Volunteer ID'] - 1]), v = holderOf_(c, t);
      (g[v] = g[v] || []).push({ i: String(r[0]), t: t, card: isSpare_(c) ? c : '', action: String(r[m['Action'] - 1] || '') }); });
    Object.keys(g).forEach((v) => Object.assign(o, timeLine_(g[v], day, tz_(), new Date()).res)); return o; }),
  statuses: (now, day) => at(now, () => statusToday_(day)),
  marks: (now, day) => at(now, () => rows_(TABS[S.STATUS]).filter((r) => r['Updated At'] instanceof RealDate && dayOf_(toDate_(r['Date']), tz_()) === day).map((r) => ({ at: r['Updated At'], place: String(r['Code']), status: String(r['Status']) }))),
  moves: (now, day) => at(now, () => { const sh = TABS[S.DEPLOY], m = headerMap_(sh); if (sh.getLastRow() < 2) return []; const v = (r, h) => r[m[h] - 1];
    return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues().filter((r) => v(r, 'Volunteer ID') && v(r, 'When') instanceof RealDate && dayOf_(v(r, 'When'), tz_()) === day)
      .map((r) => ({ at: v(r, 'When'), id: String(v(r, 'Volunteer ID')), action: String(v(r, 'Action')), place: String(v(r, 'Place')), role: String(v(r, 'Role')), from: String(v(r, 'From')), device: String(v(r, 'Device')) })); })
};
}
export const RULES_VERSION = '0.23';
