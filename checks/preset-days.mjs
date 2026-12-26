// The locked preset without a browser: on other dates, and from a picture of the day saved by an older version (before 1.9).
import { createEngine } from '../lib/rules.js';
import fs from 'node:fs';
const P = JSON.parse(fs.readFileSync(new URL('../tools/preset.json', import.meta.url))), N = P.name, T = (d) => Date.parse(d + 'T10:00:00+08:00');
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x === '' ? '' : ' · ' + x)); };
const key = (a) => JSON.stringify(a.map((p) => [p.code, +p.x, +p.y, p.level]).sort());
const lay = (e, d) => e.laptop(T(d)).layouts, whole = (l) => !!l && key(l.pins) === key(P.pins) && JSON.stringify(l.markups) === JSON.stringify(P.markups);
const start = (ls, d) => ls[Object.keys(ls).filter((n) => n.startsWith('Day · ') && n.slice(6) <= d).sort().pop()];
const save = (e, layout, d, id) => e.apply({ id, kind: 'op', action: 'saveLayout', at: new Date(T(d)).toISOString(), by: 'a@example.com', device: 'x', day: 'setup', data: { layout, mapVersion: '1.1', pins: [{ code: 'S1', x: 400, y: 300, level: 'Ground' }], markups: [] } });
const fresh = () => { const e = createEngine(); e.reset([], {}); return e; };
for (const d of ['2026-12-26', '2026-12-31', '2027-01-07', '2027-01-17']) {
  const e = fresh(); ok(d + ': the preset is there and the day starts from it', whole(lay(e, d)[N]) && whole(start(lay(e, d), d)));
  const r = save(e, 'Day · ' + d, d, 'A'); ok(d + ': pins saved for the day are kept, the preset is untouched', r.ok && start(lay(e, d), d).pins.length === 1 && whole(lay(e, d)[N]), r.error || '');
  ok(d + ': saving over the preset is refused', !save(e, N, d, 'B').ok && whole(lay(e, d)[N]));
}
const strip = (x, day) => { ['Layouts', 'Markups'].forEach((t) => { x.t[t] = x.t[t].filter((r, i) => !i || r[0] === day); }); x.t.Stations = x.t.Stations.filter((r) => r[0] !== 'RV1').map((r) => (r[0] === 'S6' ? r.slice(0, 10).concat('') : r)); return x; };
{ const e = fresh(), x = strip(e.save(), ''), f = fresh(); f.load(x); const b = f.laptop(T('2026-12-26'));
  ok('Older picture of the day: the preset and all places come back', whole(b.layouts[N]) && whole(start(b.layouts, '2026-12-26')) && P.places.every((p) => b.places[p.code])); 
  const g = fresh(); g.load(f.save()); ok('Loading it again adds nothing twice', g.laptop(T('2026-12-26')).layouts[N].pins.length === P.pins.length); }
{ const e = fresh(); save(e, 'Day · 2026-12-26', '2026-12-26', 'A'); const f = fresh(); f.load(strip(e.save(), 'Day · 2026-12-26')); const l = lay(f, '2026-12-26');
  ok('Older picture with pins saved that day: both are kept', whole(l[N]) && l['Day · 2026-12-26'].pins.length === 1); }
console.log('Bad:', bad); process.exit(bad ? 1 : 0);
