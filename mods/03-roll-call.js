// Module 03: Roll call. Base asks every station who is there; one phone per station answers.
// Saved in field/: { kind: 'roll', at, by, ended, stations: { S1: [IDs] }, answers: { S1: { at, by, missing: [IDs] } } }
export function start(m) {
  const calls = () => m.field.list('roll'), open = () => calls().find((c) => !c.ended), left = (c) => Object.keys(c.stations || {}).filter((s) => !(c.answers || {})[s]);
  const nameOf = (id) => { const p = (typeof byId === 'object' && byId[id]) || ((data && data.people) || []).find((x) => x.id === id) || ((data && data.roster) || []).find((x) => x.id === id); return (p && p.name) || id; };
  const label = (s) => m.esc(s === 'BASE' ? 'Base' : /^S\d+$/.test(s) ? 'Station ' + s.slice(1) : (typeof places === 'function' && places()[s] && places()[s].name) || ({ CA: 'Center Aisle', PM: 'Porta Mayor' }[s]) || s.replace(/^SP(\d)$/, 'Spotter $1'));
  const missing = (c) => Object.values(c.answers || {}).reduce((n, a) => n + (a.missing || []).length, 0);
  if (m.page === 'dashboard') {
    m.part({ title: 'Roll call', badge: () => { const c = open(); return c ? left(c).length + missing(c) : 0; }, draw(box) {
      const c = open(), old = calls().filter((x) => x.ended);
      const line = (x) => Object.keys(x.stations).map((s) => { const a = (x.answers || {})[s], n = x.stations[s].length; return `<div class="md-item"><b>${label(s)}</b> <span class="md-mut">${n} ${n === 1 ? 'person' : 'people'}</span> ` + (!a ? `<span class="md-tag a">No answer yet</span>` : !(a.missing || []).length ? `<span class="md-tag g">All here</span> <span class="md-mut">${m.hhmm(a.at)}</span>` : `<span class="md-tag r">${a.missing.length} missing</span> <span class="md-mut">${m.hhmm(a.at)}</span><br>${a.missing.map((i) => m.esc(nameOf(i))).join('<br>')}`) + '</div>'; }).join('');
      box.innerHTML = '<h3>Roll call</h3>' + (c ? `<p>Started ${m.hhmm(c.at)}. <b>${Object.keys(c.answers || {}).length} of ${Object.keys(c.stations).length}</b> stations answered.</p>${line(c)}<div class="md-row"><button class="dark" data-a="end">End this roll call</button></div>`
        : '<p>Every station with people gets a question on the phones: who is here?</p><div class="md-row"><button class="dark" data-a="go">Start a roll call</button></div>')
        + (old.length ? `<details><summary>Earlier today (${old.length})</summary>${old.map((x) => `<p style="margin-top:10px"><b>${m.hhmm(x.at)}</b> to ${m.hhmm(x.ended)}</p>${line(x)}`).join('')}</details>` : '');
      const g = box.querySelector('[data-a=go]'), e = box.querySelector('[data-a=end]');
      if (g) g.onclick = () => { const st = {}; ((data && data.people) || []).forEach((p) => { if (p.state === 'Deployed' && p.place && p.place !== 'BASE') (st[p.place] = st[p.place] || []).push(p.id); }); if (!Object.keys(st).length) { toast('Nobody is at a station yet.'); return; } m.field.save(m.field.newId('roll'), { kind: 'roll', at: new Date().toISOString(), by: m.device(), stations: st, answers: {} }); m.now(); };
      if (e) e.onclick = () => { m.field.save(c.id, { kind: 'roll', ended: new Date().toISOString() }); m.now(); };
    } });
    const told = new Set(); m.onStop(m.field.watch(() => { calls().forEach((c) => Object.entries(c.answers || {}).forEach(([s, a]) => { const k = c.id + s; if ((a.missing || []).length && !told.has(k)) { told.add(k); if (Date.now() - Date.parse(a.at) < 600000 && typeof note === 'function') note('md3-' + k, 'Roll call: ' + a.missing.length + ' missing at ' + label(s) + '.'); } })); }));
    return;
  }
  let pick = '';
  const draw = (box) => {
    const c = open(); if (!c) { box.innerHTML = '<h3>Roll call</h3><p class="md-mut">No roll call now. Base starts one from the dashboard.</p>'; return; }
    const l = left(c); if (pick && !l.includes(pick)) pick = '';
    if (!pick) { box.innerHTML = `<h3>Roll call</h3><p>${l.length ? 'Tap the station where you are.' : 'Every station has answered. Thank you.'}</p><div class="md-row">${l.map((s) => `<button class="ghost" data-s="${s}">${label(s)}</button>`).join('')}</div>`; box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { pick = b.dataset.s; m.now(); }; }); return; }
    box.innerHTML = `<h3>Roll call: ${label(pick)}</h3><p>Take the tick off anyone who is not here.</p><div data-hold>${c.stations[pick].map((i) => `<label class="md-chk"><input type="checkbox" checked value="${m.esc(i)}">${m.esc(nameOf(i))}</label>`).join('')}</div><div class="md-row"><button data-a="ok">Send</button><button class="ghost" data-a="x">Other station</button></div>`;
    box.querySelector('[data-a=x]').onclick = () => { pick = ''; m.now(); };
    box.querySelector('[data-a=ok]').onclick = () => { const gone = [...box.querySelectorAll('input')].filter((x) => !x.checked).map((x) => x.value); m.field.save(c.id, { kind: 'roll', answers: { [pick]: { at: new Date().toISOString(), by: m.device(), missing: gone } } }); toast(navigator.onLine ? 'Sent to Base.' : 'Saved. It is sent when there is signal.'); pick = ''; m.now(); };
  };
  m.part({ title: 'Roll call', badge: () => { const c = open(); return c && left(c).length ? 1 : 0; }, draw });
  let buzzed = m.get('buzzed', ''), later = '';
  const check = () => { const c = open(), l = c ? left(c) : []; if (!c || !l.length || later === c.id) { m.unbanner('roll'); return; } m.banner('roll', '<b>Roll call.</b> Who is at your station?', 'Answer', () => { later = c.id; m.unbanner('roll'); m.show(); }); if (buzzed !== c.id) { buzzed = c.id; m.put('buzzed', c.id); feedback('warn'); } };
  m.onStop(m.field.watch(check)); check();
}
