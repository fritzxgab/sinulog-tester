// Module 06: Time at post. Reads who is where from the dashboard; saves nothing but this laptop's limit.
export function start(m) {
  const lim = () => m.get('hours', 2), dur = (ms) => { const n = Math.max(0, Math.round(ms / 60000)); return n < 60 ? n + ' min' : Math.floor(n / 60) + ' h ' + String(n % 60).padStart(2, '0') + ' min'; };
  const now = () => Date.now(), at = (s) => ((data && data.people) || []).filter((p) => p.state === s && p.since).map((p) => ({ id: p.id, name: p.name || p.id, place: p.place, role: p.role, ms: now() - new Date(p.since) })).sort((a, b) => b.ms - a.ms);
  const long = () => at('Deployed').filter((p) => p.place !== 'BASE' && p.ms >= lim() * 3600000);
  m.part({ title: 'Time at post', quiet: true, badge: () => long().length, draw(box) {
    const d = at('Deployed').filter((p) => p.place !== 'BASE'), r = at('At Base (Deployable)').slice(0, 10), n = (c) => m.esc((places()[c] || {}).name || c);
    const row = (p, where) => `<div class="md-item" style="cursor:pointer" data-p="${m.esc(p.id)}"><b>${m.esc(p.name)}</b><br><span class="md-mut">${where}</span> <span class="md-tag ${where !== 'At Base' && p.ms >= lim() * 3600000 ? 'a' : ''}">${dur(p.ms)}</span></div>`;
    box.innerHTML = `<h3>Longest at the same post</h3><div class="md-row"><label for="md6-h" style="margin:0">Remind me after</label><select id="md6-h" style="width:auto">${[1, 1.5, 2, 3, 4, 6].map((h) => `<option value="${h}"${h === lim() ? ' selected' : ''}>${h} hour${h === 1 ? '' : 's'}</option>`).join('')}</select></div>
      ${d.length ? d.slice(0, 20).map((p) => row(p, n(p.place) + (p.role ? ' · ' + m.esc(p.role) : ''))).join('') : '<p class="md-mut">Nobody is at a station.</p>'}<h3 style="margin-top:16px">Rested the longest at Base</h3>${r.length ? r.map((p) => row(p, 'At Base')).join('') : '<p class="md-mut">Nobody is free at Base.</p>'}<p class="md-mut">Click a name to open their card and move them.</p>`;
    box.querySelector('#md6-h').onchange = (e) => { m.put('hours', +e.target.value); e.target.blur(); m.now(); };
    box.querySelectorAll('[data-p]').forEach((x) => { x.onclick = () => personCard(x.dataset.p); });
  } });
  m.every(60000, () => m.draw());
}
