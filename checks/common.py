# Shared parts of the Tester checks: pretend Firebase (emulator) on this computer, pretend people, no internet.
import os, json, re
from playwright.sync_api import sync_playwright
NM = os.environ.get('FB', '/home/claude/nm') + '/node_modules/firebase/'
URL = 'http://127.0.0.1:%s/' % os.environ.get('PORT', '5173')
PEOPLE = [{'id': '@TEST-%d' % (101 + i), 'name': 'Pretend%03d, Ana (TEST)' % i, 'cat': ['Others', 'Registered Nurse', 'Doctor', 'Student Nurse'][i % 4],
           'clear': 'Cleared' if i % 9 else 'Not Cleared', 'minor': i % 17 == 0} for i in range(int(os.environ.get('PEOPLE', '60')))]
def route(ctx):
    def h(r):
        u = r.request.url
        m = re.match(r'https://www\.gstatic\.com/firebasejs/[\d.]+/(.+)$', u)
        if m: return r.fulfill(path=NM + m.group(1), content_type='text/javascript')
        if '127.0.0.1' in u: return r.continue_()
        return r.abort()
    ctx.route('**/*', h)
def device(b, **kw):
    ctx = b.new_context(timezone_id='Asia/Manila', locale='en-PH', **kw); route(ctx)
    pg = ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    return ctx, pg
def wipe():
    import urllib.request
    for u in ['http://127.0.0.1:8088/emulator/v1/projects/sinulog-tester/databases/(default)/documents']:
        urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(u, method='DELETE'))
def seed(pg):
    pg.evaluate("async (list) => { const B = await import('/lib/bridge.js'); if (!(await B.signedIn())) await B.signIn(); await B.saveRoster(list); }", PEOPLE)
def ok(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' · ' + str(extra) if extra != '' else ''))
    ok.bad = getattr(ok, 'bad', 0) + (0 if cond else 1)
