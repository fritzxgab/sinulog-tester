# Bars but no data, with the real Firebase library: the pretend Firebase is frozen for 75 seconds while the phone still thinks it is online.
from common import *
import os, signal, subprocess, time
pid = max((int(x) for x in subprocess.check_output(['pgrep', '-x', 'java']).split()), key=lambda n: 'firestore' in open('/proc/%d/cmdline' % n).read())
with sync_playwright() as p:
    b = p.chromium.launch(); wipe(); hc, hub = device(b); hub.goto(URL); hub.wait_for_selector('#in:not([disabled])'); seed(hub)
    c, f = device(b, viewport={'width': 390, 'height': 800}); f.goto(URL + 'scanner/'); f.wait_for_selector('#gbtn button', timeout=15000); f.wait_for_timeout(3200); f.click('#gbtn button'); f.wait_for_function("data && data.roster && data.roster.length > 50", timeout=20000); f.wait_for_timeout(800)
    w0 = f.evaluate("JSON.parse(localStorage.getItem('tester.use.'+data.date)).w")
    os.kill(pid, signal.SIGSTOP)
    try:
        for i in range(101, 121): f.evaluate("i => { record('@TEST-'+i,'@TEST-'+i,Date.now(),'In'); soonSync(); }", i); f.wait_for_timeout(300)
        f.wait_for_timeout(69000); ok('No data for 75 seconds: all 20 scans are kept, the app still works', f.evaluate('pending()') == 20, f.evaluate('lastError'))
    finally: os.kill(pid, signal.SIGCONT)
    t = time.time(); f.wait_for_function('pending()===0', timeout=90000); ok('Data is back: all were sent', True, '%.0f s' % (time.time() - t)); f.wait_for_timeout(5000)
    n = hub.evaluate("async () => { const B = await import('/lib/bridge.js'); return (await B.dayReport(B.ymd(Date.now()))).events.length; }"); w = f.evaluate("JSON.parse(localStorage.getItem('tester.use.'+data.date)).w") - w0
    ok('Each scan is there once', n == 20, n); ok('Each scan was saved once, not once per retry', w <= 22, '%d saves for 20 scans' % w); ok('No page errors', not f.errs, f.errs[:2]); b.close()
print('FAILED' if ok.bad else 'ALL PASSED', ok.bad)
