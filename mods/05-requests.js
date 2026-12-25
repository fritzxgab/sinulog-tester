// Module 05: Requests by radio. A station calls Base; the laptop operator types it in and follows it up. No phone is needed at the station.
// Saved in field/ for the laptops only: { kind: 'ask', at, by, code, what, place, note, status: 'New' | 'On the way' | 'Done', steps: { <time>: status } }
// The older design, sent from a phone, is kept in archive/phone-at-station/.
export function start(m) {
  const WHAT = ['More people', 'Nurse or doctor', 'Medical supplies', 'Drinking water', 'Chairs or beds', 'Radio or battery'], ELSE = '…';   // … = not on the list: the operator types it
  const SPOTS = { S1: 'Station 1', S2: 'Station 2', S3: 'Station 3', S4: 'Station 4', S5: 'Station 5', S6: 'Station 6', S7: 'Station 7', S8: 'Station 8', CA: 'Center Aisle', PM: 'Porta Mayor', SP1: 'Spotter 1', SP2: 'Spotter 2', SP3: 'Spotter 3', SP4: 'Spotter 4' };
  const all = () => m.field.list('ask'), where = (k) => SPOTS[k] || (places()[k] || {}).name || k, tag = (s) => `<span class="md-tag ${s === 'Done' ? 'g' : s === 'On the way' ? 'a' : 'r'}">${s}</span>`, mins = (t) => { const n = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 60000)); return n < 1 ? 'just now' : n < 60 ? n + ' min ago' : Math.floor(n / 60) + ' h ' + (n % 60) + ' min ago'; };
  const set = (x, s) => { m.field.save(x.id, { kind: 'ask', status: s, steps: { [Date.now()]: s } }, x.code || 'base'); m.now(); };
  const blank = () => ({ what: '', place: '', note: '', what2: '', place2: '' }); let form = blank();   // kept here, so a refresh never empties a half-typed request
  let told = m.get('told', []); const known = (id) => { told = told.concat(id).slice(-200); m.put('told', told); };
  m.part({ title: 'Requests', badge: () => all().filter((x) => x.status === 'New').length, draw(box) {
    const l = all(), open = l.filter((x) => x.status !== 'Done').sort((a, b) => (a.status === b.status ? (a.at < b.at ? -1 : 1) : a.status === 'New' ? -1 : 1)), done = l.filter((x) => x.status === 'Done');
    const one = (x) => `<div class="md-item">${tag(x.status)} <b>${m.esc(x.what)}</b> · ${m.esc(where(x.place))}${x.note ? '<br>' + m.esc(x.note) : ''}<br><span class="md-mut">${m.hhmm(x.at)} (${mins(x.at)}) · ${m.esc(x.by)}${x.waiting ? ' · Waiting for internet' : ''}</span>${x.status === 'Done' ? '' : `<div class="md-row">${x.status === 'New' ? `<button class="dark" data-go="${x.id}">On the way</button>` : ''}<button data-done="${x.id}">Done</button></div>`}</div>`;
    const spots = Object.entries(SPOTS).concat(Object.entries(places()).filter(([k, p]) => !SPOTS[k] && p.type !== 'Base').map(([k, p]) => [m.esc(k), m.esc(p.name || k)]));
    const typed = (id, v, t, hint, on) => `<div id="${id}-box"${on ? '' : ' hidden'}><label for="${id}">${t}</label><input type="text" id="${id}" maxlength="60" placeholder="${hint}" value="${m.esc(v)}"></div>`;
    const pickOf = (id, first, list, v) => `<select id="${id}"><option value="">${first}</option>${list.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    box.innerHTML = `<h3>New request by radio</h3><label for="md5-p">Which station is calling?</label>${pickOf('md5-p', 'Choose the place', spots.concat([[ELSE, 'Another place (type it)']]), form.place)}${typed('md5-p2', form.place2, 'Type the place', 'For example: Magellan’s Cross side', form.place === ELSE)}<label for="md5-w">What do they need?</label>${pickOf('md5-w', 'Choose what they need', WHAT.map((w) => [w, w]).concat([[ELSE, 'Something else (type it)']]), form.what)}${typed('md5-w2', form.what2, 'Type what they need', 'For example: extension cord', form.what === ELSE)}
      <label for="md5-n">Note (optional)</label><input type="text" id="md5-n" maxlength="120" placeholder="For example: 2 people" value="${m.esc(form.note)}"><p class="md-mut">Don’t type a patient’s name or health details.</p><div class="md-row"><button class="dark" id="md5-s">Add the request</button></div>
      <h3 style="margin-top:14px">Open requests</h3>${open.length ? open.map(one).join('') : '<p class="md-mut">Nothing is waiting.</p>'}${done.length ? `<details><summary>Done today (${done.length})</summary>${done.map(one).join('')}</details>` : ''}`;
    const q = (id) => box.querySelector('#' + id); ['p', 'w'].forEach((k) => { const f = k === 'p' ? 'place' : 'what', box2 = q('md5-' + k + '2-box'), i = q('md5-' + k + '2'); q('md5-' + k).onchange = (e) => { form[f] = e.target.value; box2.hidden = form[f] !== ELSE; if (!box2.hidden) i.focus(); }; i.oninput = (e) => { form[f + '2'] = e.target.value; }; }); q('md5-n').oninput = (e) => { form.note = e.target.value; };
    q('md5-s').onclick = () => {
      const clean = (t) => t.replace(/\s+/g, ' ').trim(), at = form.place === ELSE ? clean(form.place2) : form.place, need = form.what === ELSE ? clean(form.what2) : form.what;
      if (!at) { toast(form.place === ELSE ? 'Type the place first.' : 'Choose the place first.'); return; } if (!need) { toast(form.what === ELSE ? 'Type what they need first.' : 'Choose what they need first.'); return; }
      const id = m.field.newId('ask'); known(id); m.field.save(id, { kind: 'ask', at: new Date().toISOString(), by: m.device(), code: 'base', what: need, place: at, note: clean(form.note), status: 'New', steps: {} }, 'base'); form = blank(); m.now(); toast('Request added.');
    };
    box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => set(l.find((x) => x.id === b.dataset.go), 'On the way'); }); box.querySelectorAll('[data-done]').forEach((b) => { b.onclick = () => set(l.find((x) => x.id === b.dataset.done), 'Done'); });
  } });
  // a request typed in on another laptop
  m.onStop(m.field.watch(() => all().forEach((x) => { if (x.status !== 'New' || told.includes(x.id)) return; known(x.id); if (typeof note === 'function') note('md5-' + x.id, 'Request: ' + x.what + ' at ' + where(x.place) + '. Open Field > Requests.'); })));
}
