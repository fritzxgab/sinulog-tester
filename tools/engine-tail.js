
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
const PRESET = __PRESET__;
const samePreset = (n) => String(n || '').replace(/\s+/g, ' ').trim().toLowerCase() === PRESET.name.toLowerCase();
const placeRow = (p) => [p.code, p.name, p.label, p.type, p.roles.map((x) => '• ' + x).join('\n'), p.max, p.chairs, p.beds, true, p.min, p.description];
function putPreset() {
  const when = Utilities.parseDate(PRESET.savedAt), base = 'Day · __PRESET_DAY__';                // the day copy is what each day starts from until pins are saved for a day
  [PRESET.name, base].forEach((n) => {
    PRESET.pins.forEach((p) => TABS.Layouts.g.push([n, p.code, p.x, p.y, PRESET.mapVersion, 'Preset', when, p.level, '', '']));
    TABS.Markups.g.push([n, 1, JSON.stringify(PRESET.markups), 'Preset', when]);
  });
}
/** A picture of the day saved by a version before 1.9 has no preset: put it in, and keep pins that were saved for that day. */
function keepPreset() {
  const L = TABS.Layouts, M = TABS.Markups, P = TABS.Stations, base = 'Day · __PRESET_DAY__';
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
export const RULES_VERSION = '__RULES__';
