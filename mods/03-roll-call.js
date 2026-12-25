// Module 03: Roll call by radio. Base calls each station; the laptop operator marks who is missing. No phone is needed at the station.
// Saved in field/ for the laptops only: { kind: 'roll', at, by, ended, stations: { S1: [IDs] }, answers: { S1: { at, by, missing: [IDs] } } }
// The older design, answered on a phone at the station, is kept in archive/phone-at-station/.
export function start(m) {
  const calls = () => m.field.list('roll'), open = () => calls().find((c) => !c.ended), left = (c) => Object.keys(c.stations || {}).filter((s) => !(c.answers || {})[s]);
  const nameOf = (id) => { const p = byId[id] || ((data && data.people) || []).find((x) => x.id === id); return (p && p.name) || id; };
  const label = (s) => m.esc(/^S\d+$/.test(s) ? 'Station ' + s.slice(1) : (places()[s] && places()[s].name) || s);
  const missing = (c) => Object.values(c.answers || {}).reduce((n, a) => n + (a.missing || []).length, 0), order = (o) => Object.keys(o).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const told = new Set(); let pick = '', gone = new Set();                      // the station being called, and who is ticked as missing
  const answer = (c, s, ids) => { told.add(c.id + s); m.field.save(c.id, { kind: 'roll', answers: { [s]: { at: new Date().toISOString(), by: m.device(), missing: ids } } }, 'base'); pick = ''; gone = new Set(); m.now(); };
  const line = (c, s, live) => {
    const a = (c.answers || {})[s], ids = c.stations[s], n = ids.length, head = `<b>${label(s)}</b> <span class="md-mut">${n} ${n === 1 ? 'person' : 'people'}</span> `;
    if (live && pick === s) return `<div class="md-item">${head}<p>Tick anyone who is missing.</p>${ids.map((i) => `<label class="md-chk"><input type="checkbox" data-gone="${m.esc(i)}"${gone.has(i) ? ' checked' : ''}>${m.esc(nameOf(i))}</label>`).join('')}<div class="md-row"><button class="dark" data-save="${m.esc(s)}">Save who is missing</button><button data-all="${m.esc(s)}">All here</button><button data-back>Cancel</button></div></div>`;
    if (!a) return `<div class="md-item">${head}<span class="md-tag a">${live ? 'Not called yet' : 'Not called'}</span>${live ? `<div class="md-row"><button data-all="${m.esc(s)}">All here</button><button data-pick="${m.esc(s)}">Show names</button></div>` : ''}</div>`;
    const l = a.missing || [];
    return `<div class="md-item">${head}${l.length ? `<span class="md-tag r">${l.length} missing</span>` : '<span class="md-tag g">All here</span>'} <span class="md-mut">${m.hhmm(a.at)}</span>${live ? ` <button data-pick="${m.esc(s)}">Change</button>` : ''}${l.map((i) => '<br>' + m.esc(nameOf(i))).join('')}</div>`;
  };
  m.part({ title: 'Roll call', badge: () => { const c = open(); return c ? left(c).length + missing(c) : 0; }, draw(box) {
    const c = open(), old = calls().filter((x) => x.ended); if (!c || !c.stations[pick]) pick = '';
    box.innerHTML = '<h3>Roll call by radio</h3>' + (c ? `<p>Started ${m.hhmm(c.at)}. <b>${Object.keys(c.answers || {}).length} of ${Object.keys(c.stations).length}</b> stations called. Call each one and ask who is there.</p>${order(c.stations).map((s) => line(c, s, true)).join('')}<div class="md-row" style="margin-top:12px"><button data-a="end">End this roll call</button></div>`
      : '<p>A headcount of every station. Call each one by radio, then mark who is there.</p><div class="md-row"><button class="dark" data-a="go">Start a roll call</button></div>')
      + (old.length ? `<details><summary>Earlier today (${old.length})</summary>${old.map((x) => `<p style="margin-top:10px"><b>${m.hhmm(x.at)}</b> to ${m.hhmm(x.ended)}</p>${order(x.stations).map((s) => line(x, s, false)).join('')}`).join('')}</details>` : '');
    const on = (sel, fn) => box.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });
    on('[data-a=go]', () => { const st = {}; ((data && data.people) || []).forEach((p) => { if (p.state === 'Deployed' && p.place && p.place !== 'BASE') (st[p.place] = st[p.place] || []).push(p.id); }); if (!Object.keys(st).length) { toast('Nobody is at a station yet.'); return; } m.field.save(m.field.newId('roll'), { kind: 'roll', at: new Date().toISOString(), by: m.device(), stations: st, answers: {} }, 'base'); m.now(); });
    on('[data-a=end]', () => { m.field.save(c.id, { kind: 'roll', ended: new Date().toISOString() }, 'base'); pick = ''; m.now(); });
    on('[data-pick]', (b) => { pick = b.dataset.pick; gone = new Set((((c.answers || {})[pick] || {}).missing) || []); m.now(); });
    on('[data-back]', () => { pick = ''; m.now(); });
    on('[data-all]', (b) => answer(c, b.dataset.all, []));
    on('[data-save]', (b) => { if (!gone.size) { toast('Tick who is missing, or press All here.'); return; } answer(c, b.dataset.save, [...gone]); });
    box.querySelectorAll('[data-gone]').forEach((x) => { x.onchange = () => { if (x.checked) gone.add(x.dataset.gone); else gone.delete(x.dataset.gone); }; });
  } });
  // another laptop marked someone missing
  m.onStop(m.field.watch(() => calls().forEach((c) => Object.entries(c.answers || {}).forEach(([s, a]) => { const k = c.id + s; if (!(a.missing || []).length || told.has(k)) return; told.add(k); if (Date.now() - Date.parse(a.at) < 600000 && typeof note === 'function') note('md3-' + k, 'Roll call: ' + a.missing.length + ' missing at ' + label(s) + '.'); }))));
}
