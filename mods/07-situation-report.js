// Module 07: Situation report. Numbers only, no names, so it can be sent to a group chat.
export function start(m) {
  function text() {
    const P = ((data && data.people) || []), on = P.filter((p) => p.state !== 'Timed Out'), cat = (p) => (byId[p.id] || {}).category || 'Others', count = (l, f) => { const o = {}; l.forEach((x) => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return o; };
    const B = ((data && data.board) || []), st = {}; ((data && data.status) || []).forEach((s) => { st[s.code] = s; }); const pl = places(), name = (c) => (pl[c] || {}).name || c, here = count(on.filter((p) => p.state === 'Deployed'), (p) => p.place);
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()), c = count(on, cat), L = ['PRACTICE (Tester)', 'SITUATION REPORT', day + ', ' + m.hhmm(Date.now()), ''];
    L.push('People', '- On duty now: ' + on.length, '- At stations: ' + on.filter((p) => p.state === 'Deployed' && p.place !== 'BASE').length, '- Free at Base: ' + on.filter((p) => p.state === 'At Base (Deployable)').length, '- On standby: ' + on.filter((p) => p.state === 'On Standby').length, '- Timed out today: ' + (P.length - on.length));
    if (on.length) L.push('', 'By background', ...Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => '- ' + k + ': ' + n));
    const act = Object.keys(pl).filter((k) => pl[k].type !== 'Base' && (st[k] || {}).status === 'Active' && (pl[k].type === 'Station' || here[k])), occ = Object.keys(pl).filter((k) => (st[k] || {}).status === 'Occupied');
    L.push('', 'Stations', ...(act.length ? act.map((k) => '- ' + name(k) + ': ' + (here[k] || 0) + ((B.find((x) => x.code === k) || {}).alerts || []).map((a) => ' (' + a + ')').join('')) : ['- None active']), ...occ.map((k) => '- ' + name(k) + ': occupied by ' + (st[k].organization || 'another group')));
    const ask = m.field.list('ask'), open = ask.filter((x) => x.status !== 'Done'), roll = m.field.list('roll')[0], heat = m.field.list('heat')[0];
    if (ask.length) L.push('', 'Requests from the field', '- Open: ' + open.length + ', done: ' + (ask.length - open.length), ...open.map((x) => '- ' + x.what + ' at ' + name(x.place) + ' (' + x.status + ')'));
    if (roll) L.push('', 'Last roll call, ' + m.hhmm(roll.at), '- ' + Object.keys(roll.answers || {}).length + ' of ' + Object.keys(roll.stations).length + ' stations answered', '- Missing: ' + Object.values(roll.answers || {}).reduce((n, a) => n + (a.missing || []).length, 0));
    if (heat) L.push('', 'Weather, ' + m.hhmm(heat.at), '- Heat index about ' + heat.hi + '°C (' + heat.level + ')', '- Chance of rain in the next 3 hours: ' + heat.rain + '%');
    return L.join('\n');
  }
  let shown = '';
  m.part({ title: 'Report', draw(box) {
    if (box.firstChild && shown) return;
    box.innerHTML = `<h3>Situation report</h3><p>Numbers only, no names. Check it before you send it.</p><div class="md-row"><button class="dark" data-a="new">Make the report</button><button data-a="copy" disabled>Copy</button><button data-a="print" disabled>Print</button></div><textarea id="md7-t" aria-label="Report" style="min-height:380px;display:none"></textarea>`;
    const t = box.querySelector('textarea'), b = (a) => box.querySelector(`[data-a=${a}]`);
    b('new').onclick = () => { shown = text(); t.value = shown; t.style.display = 'block'; b('copy').disabled = b('print').disabled = false; };
    b('copy').onclick = async () => { try { await navigator.clipboard.writeText(t.value); toast('Copied. Paste it in Messenger.'); } catch (e) { t.select(); document.execCommand('copy'); toast('Copied.'); } };
    b('print').onclick = () => { const w = window.open('', '_blank'); if (!w) { toast('The browser blocked the print page. Allow pop-ups, then try again.'); return; } w.document.title = 'Situation report'; const p = w.document.createElement('pre'); p.style.cssText = 'font:15px/1.5 Arial,sans-serif;white-space:pre-wrap;margin:24px'; p.textContent = t.value; w.document.body.append(p); w.print(); };
  } });
}
