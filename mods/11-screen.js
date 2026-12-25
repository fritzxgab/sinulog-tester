// Module 11: Night and large text, and keeping the screen on. Saved on this phone only.
export function start(m) {
  m.css(`html.md-night{filter:invert(1) hue-rotate(180deg);background:#fff}html.md-night video,html.md-night img,html.md-night .nino-wrap{filter:invert(1) hue-rotate(180deg)}html.md-big #app{zoom:1.2}`);
  const root = document.documentElement, set = () => { root.classList.toggle('md-night', !!m.get('night', false)); root.classList.toggle('md-big', !!m.get('big', false)); };
  m.onStop(() => { root.classList.remove('md-night', 'md-big'); }); set();
  let lock = null; const wake = async () => { try { if (m.get('awake', false) && !lock && !document.hidden && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } if (!m.get('awake', false) && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; } };
  m.on(document, 'visibilitychange', wake); m.onStop(() => { if (lock) lock.release().catch(() => {}); }); wake();
  const c = document.createElement('div'); c.className = 'card'; c.id = 'md-11'; const row = (k, t) => `<label class="check"><input type="checkbox" data-k="${k}"${m.get(k, false) ? ' checked' : ''}> ${t}</label>`;
  c.innerHTML = '<div class="name">Screen</div>' + row('night', 'Night colors (dark)') + row('big', 'Larger text') + (navigator.wakeLock ? row('awake', 'Keep the screen on (uses more battery)') : '');
  c.querySelectorAll('input').forEach((x) => { x.onchange = () => { m.put(x.dataset.k, x.checked); set(); wake(); }; });
  m.add(c, document.getElementById('tab-sync'), document.getElementById('btn-guide').parentNode);
}
