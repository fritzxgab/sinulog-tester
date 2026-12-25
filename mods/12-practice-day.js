// Module 12: Practice day. Everything it makes starts with PRAC-, so one press removes exactly that and nothing else.
export function start(m) {
  const box = document.createElement('div'); box.id = 'md-12';
  box.innerHTML = '<h3 style="font-size:16px;margin:14px 0 4px">Practice day</h3><p class="muted">Makes a pretend shift for today with 60 people from the test list who have no scans yet: time ins, stations, two requests and a message. Your own scans stay.</p><div class="row"><button data-a="go">Make a practice day</button><button data-a="no" class="danger">Remove the practice day</button></div><div class="st" role="status"></div>';
  m.add(box, document.getElementById('mods'));
  const st = box.querySelector('.st'), say = (t, k) => { st.textContent = t; st.className = 'st' + (k ? ' ' + k : ''); }, b = (a) => box.querySelector(`[data-a=${a}]`);
  const run = (btn, fn) => { btn.onclick = async () => { b('go').disabled = b('no').disabled = true; try { await fn(); } catch (e) { say(m.B.why(e), 'bad'); } finally { b('go').disabled = b('no').disabled = false; } }; };
  async function remove() {
    const n = await m.B.removeEvents('PRAC-'), day = m.ymd(Date.now()), s = await m.F.getDocsFromServer(m.F.query(m.F.collection(m.B.db, 'field'), m.F.where('day', '==', day))); let k = 0;
    for (const d of s.docs) if (/^PRAC-/.test(d.id)) { await m.F.deleteDoc(d.ref); k++; } m.B.counted(Math.max(1, s.size), k); return n + k;
  }
  run(b('no'), async () => { say('Removing…'); const n = await remove(); say(n ? 'The practice day is gone (' + n + ' records). Your own scans are still there.' : 'There was no practice day.', 'ok'); });
  run(b('go'), async () => {
    say('Making the practice day…'); await remove(); const d = await m.B.liveDay(), had = new Set(d.scans.map((s) => s.vid)), now = Date.now(), day0 = Date.parse(d.day + 'T00:01:00+08:00'), from = Math.max(day0, now - 4 * 3600000), span = now - 60000 - from;
    if (span < 1800000) throw new Error('It is too soon after midnight. Try again after 12:31 AM.');
    const free = d.roster.filter((p) => !had.has(p.id) && /^Cleared/.test(p.clear)).slice(0, 60); if (free.length < 20) throw new Error('Too few people without scans. Load the test volunteers first.');
    const tag = Date.now().toString(36), device = 'Practice', iso = (t) => new Date(t).toISOString(); let k = 0; const id = () => 'PRAC-' + tag + '-' + (k++);
    const tin = (i) => from + span * (.02 + .3 * i / free.length), scans = free.map((p, i) => ({ scanId: id(), id: p.id, time: iso(tin(i)), action: 'In', device }));
    free.slice(-8).forEach((p) => scans.push({ scanId: id(), id: p.id, time: iso(from + span * .85), action: 'Out', device })); await m.B.handle('upload', { device, scans });
    const ops = [], add = (action, data, f) => ops.push({ opId: id(), action, data, at: iso(from + span * f) }), team = ['Team Leader', 'Assistant Team Leader', 'Member', 'Member', 'Member'];
    ['S1', 'S2', 'S3', 'S4', 'S5'].forEach((s, i) => { add('status', { code: s, status: 'Active' }, .33); if (i < 4) add('deploy', { ids: free.slice(i * 5, i * 5 + (i === 3 ? 3 : 5)).map((p) => p.id), roles: team.slice(0, i === 3 ? 3 : 5), to: s }, .36 + i * .1); });
    const r = await m.B.handle('batch', { device, ops }), bad = r.results.filter((x) => !x.ok);
    m.field.save('PRAC-' + tag + '-a', { kind: 'ask', at: iso(now - 900000), by: 'Practice radio call', code: 'PRAC', what: 'Drinking water', place: 'S2', note: '2 gallons', status: 'New', steps: {} }, 'base');
    m.field.save('PRAC-' + tag + '-b', { kind: 'ask', at: iso(now - 2400000), by: 'Practice radio call', code: 'PRAC', what: 'More people', place: 'S4', note: '', status: 'On the way', steps: { [now - 1800000]: 'On the way' } }, 'base');
    m.field.save('PRAC-' + tag + '-c', { kind: 'say', at: iso(now - 600000), by: 'Base laptop', text: 'Practice message: please drink water and rest in the shade.', urgent: false });
    say(free.length + ' people are in, 5 stations are active.' + (bad.length ? ' ' + bad.length + ' action(s) were refused: ' + bad[0].error : '') + ' Open the dashboard and press Field.', bad.length ? 'bad' : 'ok');
  });
}
