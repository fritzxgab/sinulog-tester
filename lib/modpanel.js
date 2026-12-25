// The list of modules on the start page: a switch, a rating and a comment for each one. Comments are saved in Firestore mods/notes; Claude reads them there.
import { MODS, isOn, setSwitch } from './mods.js';
export function panel(box, B, F) {
  let sw = {}, notes = {}, ready = false; const el = (t, x, c) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
  const rows = MODS.map((x) => {
    const li = el('li'), top = el('label'), c = document.createElement('input'), name = el('b', x.no + '. ' + x.name); li.dataset.no = x.no; li.style.padding = '14px 0'; c.type = 'checkbox'; c.style.cssText = 'width:24px;height:24px;flex:none;padding:0'; c.disabled = true; top.style.cssText = 'display:flex;gap:12px;align-items:center;cursor:pointer'; name.style.fontSize = '17px'; top.append(c, name);
    const where = { scanner: 'phones', dashboard: 'dashboard', start: 'this page' }, info = el('p', x.what), src = el('p', 'On: ' + x.on.map((p) => where[p]).join(' and ') + '. Idea from: ' + x.from + '.', 'muted');
    const d = document.createElement('details'), s = el('summary', 'Comment'), sel = document.createElement('select'), t = document.createElement('textarea'), b = el('button', 'Save comment'), ok = el('span', '', 'muted');
    sel.setAttribute('aria-label', 'What to do with module ' + x.no); t.setAttribute('aria-label', 'Comment on module ' + x.no); t.maxLength = 1000; ['No opinion yet', 'Keep it', 'Change it', 'Remove it'].forEach((o) => sel.append(new Option(o, o)));
    const r = el('div', undefined, 'row'); r.append(sel, b, ok); d.append(s, t, r); li.append(top, info, src, d);
    c.onchange = async () => { c.disabled = true; try { await setSwitch(B, F, x.no, c.checked); } catch (e) { c.checked = !c.checked; ok.textContent = B.why(e); d.open = true; } c.disabled = false; };
    b.onclick = async () => { b.disabled = true; try { await F.setDoc(F.doc(B.db, 'mods', 'notes'), { n: { [x.no]: { say: sel.value, text: t.value.trim(), at: Date.now() } } }, { merge: true }); B.counted(0, 1); ok.textContent = 'Saved. Claude can read it.'; } catch (e) { ok.textContent = B.why(e); } b.disabled = false; };
    return { x, li, c, s, sel, t, d };
  });
  const ul = document.createElement('ul'); ul.append(...rows.map((r) => r.li)); box.append(ul);
  const draw = () => rows.forEach((r) => { const n = notes[r.x.no]; r.c.checked = isOn(sw, r.x.no); r.c.disabled = !ready; r.s.textContent = 'Comment' + (n && (n.text || n.say !== 'No opinion yet') ? ': ' + n.say : ''); if (n && !r.d.contains(document.activeElement)) { r.sel.value = n.say; r.t.value = n.text; } });
  F.onSnapshot(F.doc(B.db, 'mods', 'switch'), (s) => { B.counted(1, 0); sw = (s.data() || {}).on || {}; ready = true; draw(); }, () => {});
  F.onSnapshot(F.doc(B.db, 'mods', 'notes'), (s) => { B.counted(1, 0); notes = (s.data() || {}).n || {}; draw(); }, () => {});
  draw();
}
