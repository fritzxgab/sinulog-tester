// F5: the same pretend duty days through the real tracker's full code (in pretend Google Sheets) and through Tester's rules, then compared.
// Run: node checks/side-by-side.mjs <tracker backup folder> [days]
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import crypto from 'crypto';
import { createEngine } from '../lib/rules.js';
process.env.TZ = 'Asia/Manila';
const D = process.argv[2], DAYS = +process.argv[3] || 60;
const src = ['Config', 'Menu', 'Source', 'Roster', 'Scans', 'Style', 'Helpers', 'Deploy', 'Api', 'Walkins', 'Base', 'NewYear', 'Manage', 'Summary'].filter((x) => fs.existsSync(path.join(D, 'tracker-code', x + '.gs'))).map((x) => fs.readFileSync(path.join(D, 'tracker-code', x + '.gs'), 'utf8')).join('\n');
const boot = fs.readFileSync(path.join(D, 'checks/new year test.js'), 'utf8').split('const boot=String.raw`')[1].split('\n`;\n')[0];
const drive = String.raw`
var API={ setClock(t){CLOCK=t}, seed(people, ic){
  Object.keys(TABS).forEach(k=>delete TABS[k]); Object.keys(HEADERS).forEach(n=>{TABS[n]=new Sheet(n);TABS[n].g[0]=HEADERS[n].slice()});
  [S.SUMMARY,S.MATRIX,S.CLEAN,S.CHECK,S.STATE,S.TESTVOL].forEach(n=>TABS[n]=TABS[n]||new Sheet(n)); TABS[S.CLEAN].g[0]=CLEAN_HEADERS.slice();
  DEFAULT_SETTINGS.forEach(r=>TABS.Settings.g.push(r.slice())); TABS.Settings.g.find(r=>r[0]==='Main Incident Commander')[1]=ic;
  STATIONS_SEED.forEach(x=>{const z=TEAM_SIZES[x[0]]||['','']; TABS.Stations.g.push(x.concat([z[1],'','',true,z[0],'']))}); BASE_ROLES_SEED.forEach(r=>TABS['Base Roles'].g.push(r.slice()));
  TABS[S.TESTVOL].g[0]=['Test ID','Name','Category','Clearance','Minor']; people.forEach(p=>TABS[S.TESTVOL].g.push([p.id,p.name,p.cat,p.clear,p.minor?'Yes':'No']));
  for(let i=1;i<=15;i++)TABS.IDs.g.push(['@TEST-SLV*'+String(i).padStart(3,'0'),'Spare ID','','',SPARE_TYPE,'','','','']);
  TABS['Duty Days'].g.push([new Date(CLOCK),'TEST day','',true]); API.fresh(); ['Renamed v0.7.1','Renamed v0.10','Renamed v0.11','Stations v0.12'].forEach(k=>setState_(k,'yes')); API.fresh(); },
 fresh(){ [ROWS_CACHE_,BULK_,DAY_OF_].forEach(o=>Object.keys(o).forEach(k=>delete o[k])); STATE_CACHE_=null;SETTINGS_CACHE_=null;TZ_CACHE_=null;SCANS_CACHE_=null;LINKS_CACHE_=null;NAMES_CACHE_=null;ROSTER_CACHE_=null;TESTVOL_CACHE_=null;WEB_=false;DAY_FRESH_=false;BATCH_=null;RUN.start=0; },
 call(action,d){ API.fresh(); WEB_=true; try{ const r= action==='upload'?upload_('o@x',d,d.device||'P'):runBatch_('o@x',d,'Base laptop'); return JSON.stringify(r)}finally{API.fresh()} },
 today(){ API.fresh(); const r=JSON.stringify(onDutyData_()); API.fresh(); return r },
 matrix(){ API.fresh(); WEB_=true; processScans_(); API.fresh(); const g=TABS[S.MATRIX].g; const o={}; g.slice(2).forEach(r=>{ if(r&&r[0]&&r[r.length-2]) o[r[0]]=r[r.length-1] }); const m=headerMap_(TABS[S.SCANS]); const s={}; TABS[S.SCANS].g.slice(1).forEach(r=>{s[r[0]]=r[m['Result']-1]}); API.fresh(); return JSON.stringify({hours:o,results:s}) } };
`;
const ctx = { console: { log() {}, warn() {} }, MD5: (s) => crypto.createHash('md5').update(s).digest('base64') }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(boot + '\n' + src + drive, ctx); const G = ctx.API || vm.runInContext('API', ctx);
let seed = 1; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = (a) => a[Math.floor(rnd() * a.length)];
const people = Array.from({ length: 60 }, (_, i) => ({ id: '@TEST-' + (101 + i), name: 'Pretend' + i + ', Ana (TEST)', cat: pick(['Others', 'Doctor', 'Registered Nurse']), clear: i % 7 ? 'Cleared' : 'Not Cleared', minor: i % 11 === 0 }));
const sum = { days: 0, scans: 0, ops: 0, refused: 0, checks: 0, diff: 0, people: 0, hours: 0 }, kinds = {};
const clean = (s) => { const x = JSON.parse(s); delete x.serverTime; delete x.lastJob; x.people.sort((a, b) => a.id < b.id ? -1 : 1); return x; };
const same = (what, a, b, day) => { sum.checks++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) { sum.diff++; if (sum.diff < 6) { let i = 0; while (x[i] === y[i]) i++; console.log('DIFFERENT', what, 'day', day, '\n  tracker', x.slice(Math.max(0, i - 80), i + 120), '\n  tester ', y.slice(Math.max(0, i - 80), i + 120)); } } };
for (let n = 0; n < DAYS; n++) {
  seed = n * 7919 + 17; const day = '2027-01-' + String(7 + n % 11).padStart(2, '0'), t0 = Date.parse(day + 'T14:00:00+08:00'); let now = t0, k = 0;
  const ic = n % 3 ? '@TEST-103' : ''; G.setClock(now); G.seed(people, ic);
  const E = createEngine(); E.reset(people, { 'Main Incident Commander': ic, 'Usable Spare IDs': '' });
  const ids = people.map((p) => p.id), holders = ids.slice();
  for (let step = 0; step < 70; step++) {
    now += Math.floor(rnd() * 12 * 60000) + 1000; G.setClock(now); const at = now;
    if (rnd() < 0.55) {
      const up = { device: 'P' + (n % 4), walkins: [], links: [], scans: [], updates: [], views: [] };
      if (rnd() < 0.12) { const w = '@2027-WAB-' + step; up.walkins.push({ id: w, at: now, consent: { walkin: true, officer: true, at: now }, fields: { 'Family Name': pick(['Cruz', 'Tan']), 'First Name': 'Pia', Type: pick(['Doctor', 'Volunteer']), Category: 'Others', Mobile: '0918' + String(1000000 + Math.floor(rnd() * 5)) } }); holders.push(w); }
      if (rnd() < 0.25) up.links.push({ linkId: 'l' + step, card: '@TEST-SLV*00' + (1 + Math.floor(rnd() * 5)), holder: pick(holders), start: new Date(now - 60000).toISOString() });
      for (let i = 0, c = 1 + Math.floor(rnd() * 8); i < c; i++) up.scans.push({ scanId: rnd() < 0.06 ? 's' + Math.max(0, k - 2) : 's' + (k++), time: new Date(Math.max(t0 - 3600000, now - Math.floor(rnd() * (rnd() < 0.2 ? 5 * 3600000 : 600000)))).toISOString(), id: rnd() < 0.12 ? '@TEST-SLV*00' + (1 + Math.floor(rnd() * 5)) : pick(ids), device: up.device, action: pick(['', 'In', 'In', 'In', 'Out', 'Back', 'Undo Out', 'Return']), note: '' });
      sum.scans += up.scans.length; G.call('upload', up);
      up.walkins.forEach((w) => E.apply({ id: 'W-' + w.id, kind: 'walkin', pid: w.id, fields: w.fields, consent: w.consent, at: w.at, srv: at, by: 'o@x', device: up.device, day }));
      up.links.forEach((l) => E.apply({ id: l.linkId, kind: 'link', card: l.card, holder: l.holder, at: l.start, srv: at, by: 'o@x', device: up.device, day }));
      up.scans.forEach((s) => E.apply({ id: s.scanId, kind: 'scan', vid: s.id, at: s.time, action: s.action, note: '', srv: at, by: 'o@x', device: s.device, day }));
    } else {
      const on = E.today(now).people.filter((p) => p.state !== 'Timed Out').map((p) => p.id).sort(), some = () => pick(on.length ? on : ids), pl = pick(['S1', 'S2', 'S3', 'CA', 'SP1']), teams = E.today(now).teams.map((t) => t.id);
      const uniq = (m) => [...new Set(Array.from({ length: m }, some))];
      const acts = [['status', { code: pl, status: pick(['Active', 'Active', 'Occupied', 'Inactive']), organization: 'RC', personnel: 3, until: pick(['Unknown', '11:00 PM', '6:00 PM']), chairsUsed: 2 }], ['deploy', { ids: uniq(5), roles: ['Team Leader', 'Assistant Team Leader'], to: pl, anyway: rnd() < 0.6 }], ['deploy', { id: some(), to: pl, anyway: true, role: pick(['Member', 'Team Leader']) }],
        ['callBack', { id: some() }], ['callBackAll', { code: pl }], ['moveAll', { from: pl, to: pick(['S1', 'S4', 'CA']), anyway: true }], ['createTeam', { for: pl, id: 'T260101-' + n + '-' + step + '-' + pl }], ['standby', { id: some(), team: pick(teams.concat('x')), role: pick(['Member', 'Team Leader']) }], ['swap', { team: pick(teams.concat('x')), anyway: rnd() < 0.7 }], ['removeTeam', { team: pick(teams.concat('x')) }],
        ['assignBase', { role: pick(['IC', 'LOG', 'COM']), id: some(), lead: rnd() < 0.5, replace: rnd() < 0.7, move: rnd() < 0.7 }], ['assignBase', { role: 'R1', ids: uniq(2), move: true }], ['startRun', { role: 'R1', purpose: 'water' }], ['endRun', { role: 'R1' }], ['markCard', { card: '@TEST-SLV*00' + (1 + Math.floor(rnd() * 5)), lost: rnd() < 0.5 }]];
      const ops = Array.from({ length: 1 + Math.floor(rnd() * 4) }, (_, i) => { const a = pick(acts); return { opId: 'o' + step + '-' + i, action: a[0], data: a[1], at: now - 1000 }; });
      const r = JSON.parse(G.call('batch', { ops })).results; sum.ops += ops.length;
      const q = ops.map((o) => E.apply({ id: o.opId, kind: 'op', action: o.action, data: o.data, at: o.at, srv: at, by: 'o@x', device: 'Base laptop', day }));
      ops.forEach((o, i) => { kinds[o.action] = (kinds[o.action] || 0) + 1; if (!r[i].ok) sum.refused++; same('answer to ' + o.action, [r[i].ok, r[i].error, r[i].warnings], [q[i].ok, q[i].error, q[i].ok ? q[i].warnings || [] : undefined], n); });
    }
    if (step % 5 === 4) same('day picture', clean(G.today()), clean(JSON.stringify(E.today(now))), n);
  }
  now = Date.parse(day + 'T23:59:30+08:00') + 3600000; G.setClock(now);                                  // the next morning: automatic time outs
  const m = JSON.parse(G.matrix()), t = E.times(now, day), hrs = {}; Object.keys(t).forEach((id) => { hrs[id] = Math.round(t[id].stints.reduce((a, s) => a + (s.tout ? Math.max(0, new Date(s.tout) - new Date(s.tin)) : 0), 0) / 360000) / 10; });
  const sort = (o) => Object.fromEntries(Object.entries(o).sort());
  same('hours', sort(m.hours), sort(hrs), n);
  const res = E.scanResults(now, day); same('what happened to each scan', sort(Object.fromEntries(Object.entries(m.results).filter(([, v]) => v && !/sent twice/.test(v)))), sort(res), n);
  sum.days++; sum.people += Object.keys(hrs).length; sum.hours += Object.values(hrs).reduce((a, b) => a + b, 0);
}
sum.hours = Math.round(sum.hours); console.log(sum, kinds); console.log(sum.diff ? 'FAILED' : 'ALL THE SAME'); process.exit(sum.diff ? 1 : 0);
