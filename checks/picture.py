# The saved picture of the day (v1.1): made by the laptop, used by phones, made by a phone when no laptop is open, and cleared.
from common import *
with sync_playwright() as p:
    b = p.chromium.launch(); wipe()
    def dev(page):
        c, f = device(b); f.goto(URL + page + '?fast'); f.evaluate("async () => { const B = await import('/lib/bridge.js'); if (!(await B.signedIn())) await B.signIn(); window.B = B; window.n = 0; B.onChange(() => n++); }"); return c, f
    seedc, s = dev('index.html'); seed(s); seedc.close()
    UP = "async ([p, ids, a, m]) => { const t = Date.now() + (m || 0) * 60000; const r = await B.handle('upload', { device: p, scans: ids.map(i => ({ scanId: p + '-' + i + a, time: new Date(t).toISOString(), id: '@TEST-' + i, action: a })) }); return r.scans.added; }"
    WHO = "async () => { const r = await B.handle('sync', {}); return r.people.filter(x => x.state !== 'Timed Out').length; }"
    USE = "() => B.usage().r"
    c1, a = dev('scanner/index.html'); c2, z = dev('scanner/index.html'); a.evaluate(WHO); z.evaluate(WHO)
    a.evaluate(UP, ['A', [101, 102, 103], 'In', 0]); ok('A phone sees its own scans at once', a.evaluate(WHO) == 3)
    ok('No laptop open: the other phone does not know yet', z.evaluate(WHO) == 0); z.wait_for_timeout(6500)
    ok('No laptop open: the other phone finds them by itself', z.evaluate(WHO) == 3)
    lc, l = dev('dashboard/index.html'); l.evaluate("B.handle('bootstrap', {})")
    a.evaluate(UP, ['A', list(range(104, 130)), 'In', 0]); l.wait_for_timeout(5000)
    ok('Laptop open: the other phone gets the new picture by itself', z.evaluate("n") > 0 and z.evaluate(WHO) == 29, z.evaluate(WHO))
    c4, y = dev('scanner/index.html'); ok('A phone opened now has everyone', y.evaluate(WHO) == 29); r = y.evaluate(USE); ok('and it read only a few records, not the whole day', r < 12, r)
    c5, l2 = dev('dashboard/index.html'); w = l2.evaluate("async () => { const r = await B.handle('onDuty', {}); return r.people.length; }"); ok('A second laptop too', w == 29 and l2.evaluate(USE) < 12, l2.evaluate(USE))
    y.evaluate(UP, ['Y', [101], 'Out', 1]); l.wait_for_timeout(500); ok('A time out after that counts on the laptop', l.evaluate("async () => (await B.handle('onDuty', {})).people.find(x => x.id === '@TEST-101').state") == 'Timed Out')
    z.evaluate(UP, ['A', [102, 103], 'In', 0]); rep = l.evaluate("async () => { const r = await B.dayReport(B.ymd(Date.now())); return r.events.length; }"); ok('Scans already in the picture, sent again, add nothing', rep == 30, rep)
    size = l.evaluate("async () => { const F = await import('/lib/fb/firebase-firestore.js'); const s = await F.getDocs(F.collection(B.db, 'days')); return s.docs.map(d => d.data().zip ? d.data().zip.toUint8Array().length : d.data().text.length); }"); ok('Size of the saved picture', max(size) < 200000, size)
    l.evaluate("B.saveMainIc('@TEST-105')"); l.wait_for_timeout(2500)
    ok('Main Incident Commander chosen during the day: gets the role on every device', l.evaluate("async () => (await B.handle('onDuty', {})).people.find(x => x.id === '@TEST-105').role") == 'Incident Commander')
    n = l.evaluate("B.clearDay(B.ymd(Date.now()))"); l.wait_for_timeout(3000)
    ok('Clear today: everything gone on every device', [q.evaluate(WHO) for q in (a, z, y)] == [0, 0, 0] and l.evaluate("async () => (await B.handle('onDuty', {})).people.length") == 0, n)
    a.evaluate(UP, ['N', [110], 'In', 0]); l.wait_for_timeout(500); ok('and new scans work after it', l.evaluate("async () => (await B.handle('onDuty', {})).people.length") == 1)
    for q in (a, z, y, l, l2): ok('No page errors', not q.errs, q.errs[:2] or '')
    b.close()
print('FAILED' if ok.bad else 'ALL PASSED', ok.bad)
