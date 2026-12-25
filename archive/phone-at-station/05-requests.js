// Module 05: Requests from the field. A phone asks, Base answers.
// Saved in field/: { kind: 'ask', at, by, code, what, place, note, status: 'New' | 'On the way' | 'Done', steps: { <time>: status } }
export function start(m) {
  const WHAT = ['More people', 'Nurse or doctor', 'Medical supplies', 'Drinking water', 'Chairs or beds', 'Radio or battery', 'Other'];
  const all = () => m.field.list('ask'), tag = (s) => `<span class="md-tag ${s === 'Done' ? 'g' : s === 'On the way' ? 'a' : 'r'}">${s}</span>`, mins = (t) => { const n = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 60000)); return n < 1 ? 'just now' : n < 60 ? n + ' min ago' : Math.floor(n / 60) + ' h ' + (n % 60) + ' min ago'; };
  const SPOTS = { BASE: 'Base', S1: 'Station 1', S2: 'Station 2', S3: 'Station 3', S4: 'Station 4', S5: 'Station 5', S6: 'Station 6', S7: 'Station 7', S8: 'Station 8', CA: 'Center Aisle', PM: 'Porta Mayor', SP1: 'Spotter 1', SP2: 'Spotter 2', SP3: 'Spotter 3', SP4: 'Spotter 4' };
  if (m.page === 'dashboard') {
    const set = (x, s) => { m.field.save(x.id, { kind: 'ask', status: s, steps: { [Date.now()]: s } }, x.code); m.now(); };
    m.part({ title: 'Requests', badge: () => all().filter((x) => x.status === 'New').length, draw(box) {
      const l = all(), open = l.filter((x) => x.status !== 'Done').sort((a, b) => (a.status === b.status ? (a.at < b.at ? -1 : 1) : a.status === 'New' ? -1 : 1)), done = l.filter((x) => x.status === 'Done');
      const one = (x) => `<div class="md-item">${tag(x.status)} <b>${m.esc(x.what)}</b> · ${m.esc(SPOTS[x.place] || x.place)}${x.note ? '<br>' + m.esc(x.note) : ''}<br><span class="md-mut">${m.hhmm(x.at)} (${mins(x.at)}) · ${m.esc(x.by)}</span>${x.status === 'Done' ? '' : `<div class="md-row">${x.status === 'New' ? `<button class="dark" data-go="${x.id}">On the way</button>` : ''}<button data-done="${x.id}">Done</button></div>`}</div>`;
      box.innerHTML = '<h3>Requests from the field</h3>' + (open.length ? open.map(one).join('') : '<p class="md-mut">Nothing is waiting.</p>') + (done.length ? `<details><summary>Done today (${done.length})</summary>${done.map(one).join('')}</details>` : '');
      box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => set(l.find((x) => x.id === b.dataset.go), 'On the way'); }); box.querySelectorAll('[data-done]').forEach((b) => { b.onclick = () => set(l.find((x) => x.id === b.dataset.done), 'Done'); });
    } });
    let told = m.get('told', []); m.onStop(m.field.watch(() => all().forEach((x) => { if (x.status !== 'New' || told.includes(x.id)) return; told = told.concat(x.id).slice(-200); m.put('told', told); if (typeof note === 'function') note('md5-' + x.id, 'Request: ' + x.what + ' at ' + (SPOTS[x.place] || x.place) + '. Open Field > Requests.'); })));
    return;
  }
  const mine = () => all().filter((x) => x.code === m.code());
  m.part({ title: 'Ask Base', badge: () => 0, draw(box) {
    const l = mine();
    box.innerHTML = `<h3>Ask Base</h3><label for="md5-w">What do you need?</label><select id="md5-w">${WHAT.map((w) => `<option>${w}</option>`).join('')}</select><label for="md5-p">Where?</label><select id="md5-p"><option value="">Choose the place</option>${Object.entries(SPOTS).filter((x) => x[0] !== 'BASE').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <label for="md5-n">Note (optional)</label><input type="text" id="md5-n" maxlength="120" placeholder="For example: 2 people"><p class="md-mut">Don’t type a patient’s name or health details. In an emergency, use the radio or call.</p><div class="md-row"><button id="md5-s">Send to Base</button></div>
      ${l.map((x) => `<div class="md-item">${tag(x.status)} <b>${m.esc(x.what)}</b> · ${m.esc(SPOTS[x.place] || x.place)}<br><span class="md-mut">${m.hhmm(x.at)}${x.waiting ? ' · Waiting for signal' : ''}</span></div>`).join('')}`;
    const p = box.querySelector('#md5-p'); p.value = m.get('place', '');
    box.querySelector('#md5-s').onclick = () => { if (!p.value) { toast('Choose the place first.'); return; } const n = box.querySelector('#md5-n'), text = n.value.trim(); m.put('place', p.value); n.value = ''; m.field.save(m.field.newId('ask'), { kind: 'ask', at: new Date().toISOString(), by: m.device(), code: m.code(), what: box.querySelector('#md5-w').value, place: p.value, note: text, status: 'New', steps: {} }, m.code()); m.now(); toast(navigator.onLine ? 'Sent to Base.' : 'Saved. It is sent when there is signal.'); };
  } });
  let seen = m.get('seen', {}); const check = () => { const x = mine().find((y) => y.status !== 'New' && seen[y.id] !== y.status); if (!x) { m.unbanner('ask'); return; } const fresh = document.getElementById('md-ban-ask'); m.banner('ask', `<b>${m.esc(x.status)}:</b> ${m.esc(x.what)}, ${m.esc(SPOTS[x.place] || x.place)}`, 'OK', () => { seen[x.id] = x.status; m.put('seen', seen); check(); }); if (!fresh) feedback('repeat'); };
  m.onStop(m.field.watch(check)); check();
}
