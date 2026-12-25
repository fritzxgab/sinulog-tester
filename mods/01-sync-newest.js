// Module 01: Sync now gets the newest. Without it, a phone waits for the shared picture (up to about 90 seconds behind).
export function start(m) {
  let last = 0;
  m.wrap('syncNow', async (go, [manual]) => {
    if (manual && navigator.onLine && Date.now() - last > 5000) { last = Date.now(); try { await m.B.fresh(); } catch (e) { /* the normal sync says what is wrong */ } }
    return go();
  });
}
