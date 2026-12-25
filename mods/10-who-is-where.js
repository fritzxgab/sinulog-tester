// Module 10: Who is where, on the phone. Uses the picture of the day the phone already has.
export function start(m) {
  let D = null, busy = false; const open = {};
  const load = async () => { if (busy || document.hidden) return; busy = true; try { D = await m.B.handle('onDuty', {}); } catch (e) { /* the last one stays */ } finally { busy = false; } };
  m.part({ title: 'Who is where', draw(box) {
    const show = () => {
      if (!box.isConnected) return; if (!D) { box.innerHTML = '<h3>Who is where</h3><p class="md-mut">Loading…</p>'; return; }
      const st = {}, by = {}; D.status.forEach((s) => { st[s.code] = s; }); D.people.filter((p) => p.state !== 'Timed Out').forEach((p) => { const k = p.state === 'Deployed' ? p.place || 'BASE' : p.state === 'On Standby' ? 'Standby' : 'BASE'; (by[k] = by[k] || []).push(p); });
      const names = {}; (D.board || []).forEach((b) => { names[b.code] = b.name || b.label; }); const codes = ['BASE', 'Standby'].concat(D.status.map((s) => s.code).filter((c) => c !== 'BASE')).filter((c) => by[c] || (st[c] && ['Active', 'Occupied'].includes(st[c].status) && c !== 'BASE'));
      box.innerHTML = '<h3>Who is where</h3>' + (codes.length ? codes.map((c) => { const l = (by[c] || []).sort((a, b) => (/Team Leader/.test(b.role) - /Team Leader/.test(a.role)) || a.name.localeCompare(b.name)), s = (st[c] || {}).status;
        return `<details data-c="${m.esc(c)}"${open[c] ? ' open' : ''} class="md-item"><summary style="cursor:pointer;padding:4px 0"><b>${m.esc(c === 'BASE' ? 'Base' : c === 'Standby' ? 'On standby' : /^S\d$/.test(c) ? 'Station ' + c[1] : names[c] || c)}</b> · ${l.length} ${s === 'Occupied' ? '<span class="md-tag">Occupied</span>' : s === 'Active' && !l.length ? '<span class="md-tag a">Nobody there</span>' : ''}</summary>${l.slice(0, 80).map((p) => `<div style="padding:5px 0 5px 14px">${m.esc(p.name)}${p.role ? ` <span class="md-mut">${m.esc(p.role)}</span>` : ''}</div>`).join('') || '<div class="md-mut" style="padding:5px 14px">Nobody</div>'}</details>`; }).join('') : '<p class="md-mut">Nobody is on duty yet.</p>') + '<p class="md-mut">Can be up to about 90 seconds behind. Sync now gets the newest.</p>';
      box.querySelectorAll('details').forEach((d) => { d.ontoggle = () => { open[d.dataset.c] = d.open; }; });
    };
    if (!D) show(); load().then(show);
  } });
}
