# A whole pretend shift with faked times: 277 people, 4 phones (one with the iPhone's browser engine), one dashboard, bad signal.
# Run: PEOPLE=277 python3 checks/shift.py [folder for pictures]. The right hours are worked out here on their own, then compared.
from common import *
import time, sys, random, datetime
SHOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'; R = random.Random(27); MIN = 60000
now = int(time.time() * 1000); day0 = (now + 28800000) // 86400000 * 86400000 - 28800000
length = (now - 4 * MIN) - (day0 + 5 * MIN); assert length > 60 * MIN, 'Too early in the day for this check'
at = lambda f: int(day0 + 5 * MIN + f * length)                      # f = 0 is the start of the shift, 1 is just before now
want = {}; ids = ['@TEST-%d' % (101 + i) for i in range(277)]
with sync_playwright() as p:
    b = p.chromium.launch(); wk = None
    try: wk = p.webkit.launch()
    except Exception as e: print('No iPhone engine here:', str(e)[:80])
    wipe(); hc, hub = device(b); hub.goto(URL); hub.wait_for_selector('#in:not([disabled])'); seed(hub); hub.reload(); hub.wait_for_selector('#app:not([hidden])', timeout=20000)
    ph = []
    for i in range(4):
        kw = dict(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True)
        if i == 3 and wk: kw = {k: v for k, v in p.devices['iPhone 13'].items() if k != 'default_browser_type'}
        c, f = device(wk if i == 3 and wk else b, **kw); f.goto(URL + 'scanner/'); f.wait_for_selector('#gbtn button', timeout=15000); f.wait_for_timeout(3200); f.click('#gbtn button')
        f.wait_for_function("data && data.roster && data.roster.length > 250", timeout=30000)
        if f.query_selector('#gd-ok'): f.click('#gd-ok')
        ph.append((c, f))
    ok('Four phones signed in' + (', one with the iPhone engine' if wk else ''), True)
    dc, d = device(b, viewport={'width': 1366, 'height': 800}); d.goto(URL + 'dashboard/'); d.wait_for_selector('#gbtn button', timeout=15000); d.wait_for_timeout(3200); d.click('#gbtn button'); d.wait_for_function("data && data.board && data.roster", timeout=30000); d.wait_for_timeout(800); d.evaluate('closeSheet()')
    def scan(k, rows): ph[k][1].evaluate("rows => { rows.forEach(([i,t,a]) => record(i,i,t,a)); }", rows)
    def drained(k, s=90000): ph[k][1].wait_for_function("pending()===0 && !syncing", timeout=s)
    # slow mobile signal on phone 1, from here to the end
    ph[0][0].new_cdp_session(ph[0][1]).send('Network.emulateNetworkConditions', {'offline': False, 'latency': 900, 'downloadThroughput': 40000, 'uploadThroughput': 15000})
    # 1. everyone arrives (first fifth of the shift); phones 2 and 4 lose signal, and 40 people are scanned on BOTH of them
    tin = {i: at(R.uniform(0, .18)) for i in ids}
    ph[1][0].set_offline(True); ph[3][0].set_offline(True)
    q = [[], [], [], []]
    for n, i in enumerate(ids):
        k = n % 4; q[k].append([i, tin[i], 'In'])
        if n < 40: q[1].append([i, tin[i] + 90000, 'In']); q[3].append([i, tin[i] + 200000, 'In'])
    for k in range(4): scan(k, q[k])
    ph[0][1].wait_for_timeout(2500); ok('Two phones with no signal keep their scans', ph[1][1].evaluate('pending()') == len(q[1]) and ph[3][1].evaluate('pending()') == len(q[3]), [len(x) for x in q])
    drained(0); drained(2)
    # 2. time outs reach the server BEFORE the time ins still waiting on phones 2 and 4
    out = {}
    for n, i in enumerate(ids):
        if n % 14 == 5: continue                                       # 20 people forget to time out
        out[i] = tin[i] + int(length * R.uniform(.45, .75))
    done = list(out); scan(2, [[i, out[i], 'Out'] for i in done[:130]]); drained(2)
    ph[1][1].reload(); ph[1][1].wait_for_function("typeof pending==='function' && data", timeout=20000); ok('Phone 2 closed and reopened with no signal: nothing lost', ph[1][1].evaluate('pending()') == len(q[1]))   # the iPhone engine can't reload in the tool's offline mode: see reopen.py
    # 3. signal comes and goes on phone 2
    for _ in range(6): ph[1][0].set_offline(False); ph[1][1].wait_for_timeout(R.randint(80, 700)); ph[1][0].set_offline(True); ph[1][1].wait_for_timeout(150)
    ph[1][0].set_offline(False); ph[3][0].set_offline(False); t = time.time(); ph[1][1].evaluate('syncNow(true)'); ph[3][1].evaluate('syncNow(true)'); drained(1); drained(3); ok('Signal back: every waiting scan was sent', True, '%.1f s' % (time.time() - t))
    scan(0, [[i, out[i], 'Out'] for i in done[130:]]); drained(0)
    # 4. 25 people come back after a break, on another phone, and 15 of them leave again
    back = {}; again = {}
    for n, i in enumerate(done[::10][:25]):
        back[i] = out[i] + int(length * .05)
        if n < 15: again[i] = back[i] + int(length * .08)
    scan(3, [[i, back[i], 'Back'] for i in back]); scan(1, [[i, again[i], 'Out'] for i in again]); drained(3); drained(1)
    # the right answer, worked out without the app
    for n, i in enumerate(ids):
        ms = (out[i] - tin[i]) if i in out else 0
        if i in again: ms += again[i] - back[i]
        want[i] = (tin[i], round(ms / 3600000, 2))
    on = {i for i in ids if i not in out or (i in back and i not in again)}
    JS = "async () => { const B = await import('/lib/bridge.js'); const r = await B.dayReport(B.ymd(Date.now())); const o = {}; Object.entries(r.times).forEach(([k,x]) => o[k] = [new Date(x.tin).getTime(), x.hours]); return [r.events.filter(e=>e.kind==='scan').length, o]; }"
    n, got = hub.evaluate(JS); sent = sum(map(len, q)) + len(out) + len(back) + len(again)
    ok('Every scan is saved once', n == sent, '%d of %d' % (n, sent)); ok('277 people have a record', len(got) == 277, len(got))
    # two scans of one person within 5 minutes count once; both were marked In, so the first one stays
    bad = [(i, want[i], got.get(i)) for i in ids if i not in got or abs(got[i][0] - want[i][0]) > 1000 or abs(got[i][1] - want[i][1]) > .011]
    ok('Time in and hours are right for all 277', not bad, bad[:3] or 'total %.1f hours' % sum(x[1] for x in got.values()))
    d.wait_for_function("(data.people||[]).filter(p=>p.state!=='Timed Out').length===%d" % len(on), timeout=30000); ok('Dashboard shows exactly who is still on duty', set(d.evaluate("data.people.filter(p=>p.state!=='Timed Out').map(p=>p.id)")) == on, len(on))
    f = ph[3][1]; f.evaluate('syncNow(true)'); f.wait_for_timeout(1500)
    SEEN = "(data.people||[]).filter(p=>p.state!=='Timed Out').map(p=>p.id)"; t = time.time()     # phones follow a picture saved about every 90 seconds
    while time.time() - t < 260 and set(f.evaluate(SEEN)) != on: f.wait_for_timeout(2000)
    ok('Phone 4 agrees with the dashboard', set(f.evaluate(SEEN)) == on, 'after %.0f s, missing %d, extra %d' % (time.time() - t, len(on - set(f.evaluate(SEEN))), len(set(f.evaluate(SEEN)) - on)))
    for k in (0, 1, 2):
        t = time.time()
        while time.time() - t < 200 and set(ph[k][1].evaluate(SEEN)) != on: ph[k][1].wait_for_timeout(1000)
        ok('Phone %d agrees too' % (k + 1) + (' (slow signal)' if k == 0 else ''), set(ph[k][1].evaluate(SEEN)) == on, '%.0f s later' % (time.time() - t))
    # 5. a wrong clock, a double tap and an unknown card
    i = sorted(on)[0]; b4 = got[i]; f.evaluate("i => { for (let k=0;k<10;k++) record(i,i,Date.now()+k,'In'); }", i); drained(3); ok('Ten taps on the same person change nothing', hub.evaluate(JS)[1][i] == b4)
    f.evaluate("record('@TEST-999','@TEST-999',Date.now(),'In')"); drained(3); hub.wait_for_timeout(500); ok('A card that is not on the list does not break the day', len([k for k in hub.evaluate(JS)[1] if k in want]) == 277)
    d.screenshot(path=SHOT + '/shift.png'); f.click('#nav-sum'); f.wait_for_selector('#tab-sum .s-card', timeout=10000); f.screenshot(path=SHOT + '/shift-iphone.png')
    for nm, x in [('start page', hub), ('dashboard', d)] + [('phone %d' % (k + 1), ph[k][1]) for k in range(4)]: ok('No page errors: ' + nm, not x.errs, x.errs[:3] or '')
    b.close(); wk and wk.close()
print('FAILED' if ok.bad else 'ALL PASSED', ok.bad)
