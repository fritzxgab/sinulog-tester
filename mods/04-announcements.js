// Module 04: Announcements from Base to every phone.
// Saved in field/: { kind: 'say', at, by, text, urgent, off, seen: { <phone code>: time } }
export function start(m) {
  const all = () => m.field.list('say');
  if (m.page === 'dashboard') {
    const quick = ['Please drink water and rest in the shade.', 'Team Leaders: please come to Base.', 'Shift change in 15 minutes.', 'Please return your Spare ID card before you leave.'];
    m.part({ title: 'Announce', draw(box) {
      const list = all();
      box.innerHTML = `<h3>Send a message to all phones</h3><textarea id="md4-t" maxlength="240" aria-label="Message" placeholder="Type a short message"></textarea><label class="md-chk"><input type="checkbox" id="md4-u">Urgent (red on the phones)</label>
        <div class="md-row"><button class="dark" id="md4-s">Send</button></div><p class="md-mut">Or start from one of these:</p>${quick.map((q, i) => `<div><button data-q="${i}" style="margin:0 0 6px;text-align:left">${m.esc(q)}</button></div>`).join('')}<p class="md-mut">Never put a patient’s name or health details here.</p>
        ${list.length ? '<h3 style="margin-top:14px">Sent today</h3>' : ''}${list.map((x) => `<div class="md-item">${x.urgent ? '<span class="md-tag r">Urgent</span> ' : ''}${m.esc(x.text)}<br><span class="md-mut">${m.hhmm(x.at)} · Seen on ${Object.keys(x.seen || {}).length} phone(s)${x.waiting ? ' · Waiting for internet' : ''}${x.off ? ' · Taken down' : ''}</span>${x.off ? '' : ` <button data-off="${x.id}">Take down</button>`}</div>`).join('')}`;
      const t = box.querySelector('#md4-t'); box.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { t.value = quick[b.dataset.q]; t.focus(); }; });
      box.querySelectorAll('[data-off]').forEach((b) => { b.onclick = () => { m.field.save(b.dataset.off, { kind: 'say', off: new Date().toISOString() }); m.now(); }; });
      box.querySelector('#md4-s').onclick = () => { const text = t.value.replace(/\s+/g, ' ').trim(); if (!text) { t.focus(); return; } const urgent = box.querySelector('#md4-u').checked; t.value = ''; m.field.save(m.field.newId('say'), { kind: 'say', at: new Date().toISOString(), by: m.device(), text, urgent, seen: {} }); m.now(); toast('Sent to the phones.'); };
    } });
    return;
  }
  const mine = () => all().filter((x) => !x.off);
  m.part({ title: 'Announcements', draw(box) { const l = mine(); box.innerHTML = '<h3>Announcements</h3>' + (l.length ? l.map((x) => `<div class="md-item">${x.urgent ? '<span class="md-tag r">Urgent</span> ' : ''}${m.esc(x.text)}<br><span class="md-mut">${m.hhmm(x.at)}</span></div>`).join('') : '<p class="md-mut">Nothing from Base today.</p>'); } });
  m.css('.md-ban.md-red{background:#b91c1c}'); let buzzed = m.get('buzzed', []);
  const check = () => {
    const x = mine().filter((y) => !(y.seen || {})[m.code()]).sort((a, b) => (!!b.urgent - !!a.urgent) || (a.at < b.at ? -1 : 1))[0];
    if (!x) { m.unbanner('say'); return; }
    m.banner('say', '<b>Base:</b> ' + m.esc(x.text), 'Got it', () => { m.field.save(x.id, { kind: 'say', seen: { [m.code()]: new Date().toISOString() } }); check(); });
    document.getElementById('md-ban-say').classList.toggle('md-red', !!x.urgent);
    if (!buzzed.includes(x.id)) { buzzed = buzzed.concat(x.id).slice(-50); m.put('buzzed', buzzed); feedback(x.urgent ? 'warn' : 'repeat'); }
  };
  m.onStop(m.field.watch(check)); check();
}
