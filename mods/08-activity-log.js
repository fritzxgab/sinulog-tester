// Module 08: Activity log. Reads what this laptop already has; it costs no extra reads and saves nothing.
export function start(m) {
  let find = '', kind = 'All', rows = [], busy = false;
  const name = (id) => (byId[id] || {}).name || id, place = (c) => (places()[c] || {}).name || c;
  async function load() {
    if (busy) return; busy = true;
    try {
      const L = await m.B.dayLog(), o = [];
      L.scans.forEach((s) => o.push([Date.parse(s.at), 'Scan', name(s.vid) + ' · ' + (s.action === 'In' ? 'time in' : s.action === 'Out' ? 'time out' : s.action === 'Back' ? 'back on duty' : 'scan'), s.device]));
      L.moves.forEach((x) => o.push([Date.parse(x.at), 'Deployment', name(x.id) + ' · ' + x.action + (x.place && x.place !== x.from ? ' · ' + place(x.place) : '') + (x.role ? ' · ' + x.role : ''), x.device]));
      L.marks.forEach((x) => o.push([Date.parse(x.at), 'Station', place(x.place) + ' · ' + x.status, '']));
      m.field.list('roll').forEach((x) => { o.push([Date.parse(x.at), 'Roll call', 'Started', x.by]); Object.entries(x.answers || {}).forEach(([s, a]) => o.push([Date.parse(a.at), 'Roll call', place(s) + ' · ' + ((a.missing || []).length ? a.missing.length + ' missing: ' + a.missing.map(name).join('; ') : 'all here'), a.by])); if (x.ended) o.push([Date.parse(x.ended), 'Roll call', 'Ended', x.by]); });
      m.field.list('say').forEach((x) => o.push([Date.parse(x.at), 'Announcement', x.text, x.by]));
      m.field.list('ask').forEach((x) => { o.push([Date.parse(x.at), 'Request', x.what + ' · ' + place(x.place) + (x.note ? ' · ' + x.note : ''), x.by]); Object.entries(x.steps || {}).forEach(([t, s]) => o.push([+t, 'Request', x.what + ' · ' + place(x.place) + ' · ' + s, 'Base'])); });
      rows = o.filter((r) => r[0]).sort((a, b) => b[0] - a[0]);
    } finally { busy = false; }
  }
  const pass = () => rows.filter((r) => (kind === 'All' || r[1] === kind) && (!find || (r[2] + ' ' + r[3]).toLowerCase().includes(find)));
  const list = (box) => { const l = pass(); box.querySelector('#md8-l').innerHTML = `<p class="md-mut">${l.length} line(s)${l.length > 200 ? ', the newest 200 are shown' : ''}</p>` + l.slice(0, 200).map((r) => `<div class="md-item"><b>${m.hhmm(r[0])}</b> <span class="md-tag">${r[1]}</span><br>${m.esc(r[2])}</div>`).join(''); };
  m.part({ title: 'Log', draw(box) {
    if (!box.querySelector('#md8-l')) {
      box.innerHTML = `<h3>What happened today</h3><div class="md-row"><input type="text" id="md8-q" placeholder="Search a name or a place" style="flex:1 1 180px;width:auto"><select id="md8-k" style="width:auto">${['All', 'Scan', 'Deployment', 'Station', 'Roll call', 'Announcement', 'Request'].map((k) => `<option>${k}</option>`).join('')}</select><button id="md8-c">Save as a file</button></div><p class="md-mut">The file has names in it. Keep it private.</p><div id="md8-l"></div>`;
      box.querySelector('#md8-q').oninput = (e) => { find = e.target.value.trim().toLowerCase(); list(box); }; box.querySelector('#md8-k').onchange = (e) => { kind = e.target.value; e.target.blur(); list(box); };
      box.querySelector('#md8-c').onclick = () => { const q = (x) => '"' + String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"', a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + ['Time,Kind,What,By'].concat(pass().slice().reverse().map((r) => [m.hhmm(r[0]), r[1], r[2], r[3]].map(q).join(','))).join('\r\n')], { type: 'text/csv' })); a.download = 'Tester activity log ' + m.ymd(Date.now()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
    }
    load().then(() => { if (box.isConnected) list(box); }).catch((e) => m.bad(e));
  } });
}
