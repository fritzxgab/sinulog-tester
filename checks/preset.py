# The locked preset: there from the start, can't be changed, replaced or removed; an edited copy becomes a new layout.
from common import *
import json, os, sys
P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools', 'preset.json'))); N = P['name']
SHOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
with sync_playwright() as p:
    b = p.chromium.launch(); wipe()
    hc, hub = device(b); hub.goto(URL); hub.wait_for_selector('#in:not([disabled])'); seed(hub)
    dc, d = device(b, viewport={'width': 1366, 'height': 800}); d.goto(URL + 'dashboard/')
    d.wait_for_selector('#gbtn button', timeout=15000); d.wait_for_timeout(3200); d.click('#gbtn button')
    d.wait_for_function("data && data.layouts && data.places", timeout=20000); d.wait_for_timeout(1500); d.evaluate('closeSheet()')
    same = """(P) => { const l = data.layouts[P.name]; const q = (a) => JSON.stringify(a.map(x => [x.code, +x.x, +x.y, x.level]).sort());
      return !!l && q(l.pins) === q(P.pins) && JSON.stringify(l.markups) === JSON.stringify(P.markups); }"""
    ok('The preset has the same pins and markups as the spreadsheet version', d.evaluate(same, P), [len(P['pins']), len(P['markups'])])
    ok('All its places are there, with names and descriptions', d.evaluate("(P) => P.places.every(x => data.places[x.code] && data.places[x.code].active && data.places[x.code].name === x.name)", P), len(P['places']))
    ok('It is on the map from the start', d.evaluate("currentLayout().pins.length") == len(P['pins']), d.evaluate("currentLayout().name"))
    d.screenshot(path=SHOT + '/preset-map.png')
    def refused(a, x): return d.evaluate("([a,x]) => call(a,x).then(r => (r && r.ok === false ? r.error : 'ACCEPTED'), e => e.message)", [a, x])
    one = [{'code': 'S1', 'x': 1, 'y': 1, 'level': 'Ground'}]
    for n in (N, N.upper() + ' ', N.replace(' ', '  ')):
        r = refused('saveLayout', {'layout': n, 'mapVersion': '1.1', 'pins': one, 'markups': []}); ok('Saving over it is refused: "%s"' % n, 'locked' in r, r[:60])
    r = refused('removePlace', {'code': 'RV1'}); ok('Its places can\'t be removed', 'locked preset' in r, r[:70])
    # Through the screens: edit the preset, move a pin, save as a new layout
    d.evaluate("enterEdit()"); d.wait_for_selector('#ew-today'); t = d.inner_text('#sheet'); ok('Edit Mode offers a new layout from the locked preset', 'Make a new layout from the locked preset: ' + N in t)
    d.click('text=Make a new layout from the locked preset'); ok('The bar says it is a new layout', 'new layout made from' in d.inner_text('#edit-bar'), d.inner_text('#edit-bar')[:80])
    d.evaluate("edit.pins.find(p => p.code === 'S1').x = 250.5; markDirty()")
    d.evaluate("edit = null; enterEdit()"); ok('Unsaved changes come back as a copy, not as the preset', d.evaluate("edit.copyOf") == N and d.evaluate("edit.target") == '')
    d.evaluate("saveFlow()"); d.wait_for_selector('#cp-n'); d.screenshot(path=SHOT + '/preset-save.png')
    d.click('#cf-go'); ok('A name is needed', 'Type a name' in d.inner_text('#cp-err'))
    d.fill('#cp-n', N.lower()); d.click('#cf-go'); ok('Its own name is refused', 'locked preset' in d.inner_text('#cp-err'))
    d.fill('#cp-n', 'Fiesta copy'); d.click('#cf-go'); d.wait_for_function("!edit && data.layouts['Fiesta copy']", timeout=15000); d.wait_for_timeout(1500)
    ok('The copy is saved with the change', d.evaluate("data.layouts['Fiesta copy'].pins.find(p => p.code === 'S1').x") == 250.5); ok('The preset is unchanged', d.evaluate(same, P))
    d.evaluate("closeSheet(); enterEdit()"); d.wait_for_selector('#ew-today'); d.click('#ew-today'); d.wait_for_timeout(300)
    if d.query_selector('text=Unlock >> visible=true'): d.evaluate("[...document.querySelectorAll('#sheet button')].find(b => b.textContent.trim() === 'Unlock')?.click()")
    d.wait_for_function('edit', timeout=5000); d.evaluate("saveFlow()"); d.wait_for_selector('#sv-over', state='attached')
    ok('The preset is not in the list of layouts to replace', d.evaluate("[...document.querySelectorAll('#sv-over option')].map(o => o.value)") == ['Fiesta copy'])
    d.evaluate("closeSheet(); edit = null; store.del('draft')")
    # Clearing the saved setup, and another device
    hub.evaluate("async () => { const B = await import('/lib/bridge.js'); await B.clearDay('setup'); }"); d.reload(); d.wait_for_function("typeof data !== 'undefined' && data && data.layouts", timeout=30000); d.wait_for_timeout(2500); d.evaluate("refresh(true)"); d.wait_for_timeout(2500)
    ok('The copy is gone after clearing the setup', not d.evaluate("!!data.layouts['Fiesta copy']"), d.evaluate("Object.keys(data.layouts)"))
    ok('Clearing the setup removes the copy, not the preset', d.evaluate(same, P))
    ok('No errors on the page', not d.errs, d.errs)
    b.close()
print('Bad:', getattr(ok, 'bad', 0)); sys.exit(1 if getattr(ok, 'bad', 0) else 0)
