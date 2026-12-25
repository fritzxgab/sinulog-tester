# The modules (mods/): each one works, stops cleanly when it is turned off, and leaves the duty records alone.
from common import *
import sys, time
SHOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
def until(pg, js, name, arg=None, ms=20000):
    try: pg.wait_for_function(js, arg=arg, timeout=ms); ok(name, True)
    except Exception: ok(name, False, pg.errs[:2])
with sync_playwright() as p:
    b = p.chromium.launch(); wipe()
    hc, hub = device(b, viewport={'width': 1000, 'height': 900}); hub.goto(URL); hub.wait_for_selector('#in:not([disabled])'); seed(hub); hub.reload(); hub.wait_for_selector('#app:not([hidden])', timeout=20000)
    until(hub, "document.querySelectorAll('#modlist li').length===12 && !document.querySelector('#modlist input').disabled", 'Start page lists 12 modules')
    def switch(no, on):
        hub.evaluate("async ([n,o]) => { const M = await import('/lib/mods.js'), B = await import('/lib/bridge.js'), F = await import('/lib/fb/firebase-firestore.js'); await M.setSwitch(B, F, n, o); }", [no, on])
    # 12 practice day
    hub.evaluate("async () => { const B = await import('/lib/bridge.js'); await B.handle('upload',{device:'me',scans:[{scanId:'MINE1',id:'@TEST-102',time:new Date().toISOString(),action:'In'}]}); }")
    hub.click('#md-12 [data-a=go]'); until(hub, "/people are in/.test(document.querySelector('#md-12 .st').textContent)", '12 Practice day is made', ms=60000); print('   ', hub.inner_text('#md-12 .st')); ok('12 No action was refused', 'refused' not in hub.inner_text('#md-12 .st'))
    # 02 one sign-in: a new tab on the same device opens by itself
    d = hc.new_page(); d.errs = []; d.on('pageerror', lambda e: d.errs.append(str(e))); d.set_viewport_size({'width': 1280, 'height': 720}); d.goto(URL + 'dashboard/')
    until(d, "typeof data==='object' && data && data.board && !document.getElementById('app').classList.contains('hidden')", '02 Dashboard opens without a second sign-in', ms=30000); d.wait_for_timeout(1500); d.evaluate('closeSheet()')
    until(d, "document.getElementById('btn-field')", 'Dashboard has the Field button')
    ok('Every top button still fits at 1280', d.evaluate("[...document.querySelector('header').children].every(c=>c.getBoundingClientRect().right<=innerWidth)"))
    ph = []
    for i in range(2):
        c, f = device(b, viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True); f.goto(URL + 'scanner/'); f.wait_for_selector('#gbtn button', timeout=15000); f.wait_for_timeout(3200); f.click('#gbtn button')
        f.wait_for_function("data && data.roster && data.roster.length > 50", timeout=20000); f.wait_for_timeout(500); f.evaluate('closeSheet()'); ph.append((c, f))
    f, g = ph[0][1], ph[1][1]; until(f, "document.getElementById('nav-field')", 'Phone has the Field tab')
    before = hub.evaluate("async () => { const B = await import('/lib/bridge.js'); return JSON.stringify((await B.dayReport(B.ymd(Date.now()))).times); }")
    d.click('#btn-field'); tab = lambda no: (d.click('#md-tabs [data-k="%s"]' % no), d.wait_for_timeout(350))
    # 04 announcement
    tab('04'); d.screenshot(path=SHOT + '/m04.png'); d.fill('#md4-t', 'Team Leaders to Base <b>now</b>'); d.check('#md4-u'); d.click('#md4-s')
    until(f, "document.getElementById('md-ban-say') && /Team Leaders to Base <b>now/.test(document.getElementById('md-ban-say').textContent)", '04 Message is on the phone, urgent one first, shown as plain text'); f.wait_for_timeout(300); f.screenshot(path=SHOT + '/m04p.png')
    f.click('#md-ban-say button'); until(d, "/Seen on 1 phone/.test(document.getElementById('md-body').textContent)", '04 Base sees that one phone has seen it')
    f.click('#md-ban-say button'); f.click('#nav-field')
    # a second laptop: it must hear about requests and missing people
    c2, e2 = device(b, viewport={'width': 1366, 'height': 768}); e2.goto(URL + 'dashboard/'); e2.wait_for_selector('#gbtn button', timeout=15000); e2.wait_for_timeout(3200); e2.click('#gbtn button'); until(e2, "typeof data==='object' && data && data.board && document.getElementById('btn-field')", 'A second laptop is open', ms=30000); e2.wait_for_timeout(1200); e2.evaluate('closeSheet()')
    ok('03 and 05 are not on the phones', f.evaluate("!document.getElementById('md-03') && !document.getElementById('md-05') && !!document.getElementById('md-10')"))
    # 05 request by radio
    tab('05'); d.click('#md5-s'); ok('05 Nothing is saved without a place', d.locator('#md-body [data-go]').count() == 1); d.select_option('#md5-p', 'S3'); d.fill('#md5-n', '2 people'); d.evaluate("document.activeElement.blur()"); d.evaluate("render()"); d.wait_for_timeout(500)
    ok('05 A refresh keeps the half-typed request', d.input_value('#md5-n') == '2 people' and d.input_value('#md5-p') == 'S3'); hc.set_offline(True); d.select_option('#md5-w', 'More people'); d.click('#md5-s'); d.wait_for_timeout(500)
    ok('05 With no internet the request waits on the laptop', 'Waiting for internet' in d.inner_text('#md-body')); ok('05 The form is empty again', d.input_value('#md5-n') == '' and d.input_value('#md5-p') == ''); d.screenshot(path=SHOT + '/m05.png'); hc.set_offline(False)
    until(e2, "/Requests/.test(document.getElementById('btn-field').textContent) || [...document.querySelectorAll('#btn-field .md-n')].some(x=>x.textContent==='2')", '05 The second laptop has it when the internet is back', ms=40000)
    d.evaluate("[...document.querySelectorAll('#md-body .md-item')].find(x=>/Station 3/.test(x.textContent)).querySelector('[data-go]').click()"); until(d, "[...document.querySelectorAll('#md-body .md-item')].some(x=>/On the way/.test(x.querySelector('.md-tag').textContent)&&/Station 3/.test(x.textContent))", '05 On the way')
    ok('05 The typing boxes are hidden until needed', d.is_hidden('#md5-w2') and d.is_hidden('#md5-p2')); d.select_option('#md5-p', label='Another place (type it)'); d.select_option('#md5-w', label='Something else (type it)'); d.click('#md5-s'); d.wait_for_timeout(200); ok('05 Typed place is asked for', 'Type the place' in d.inner_text('body')); d.fill('#md5-p2', 'North gate <b>x</b>'); d.fill('#md5-w2', 'Extension cord'); d.evaluate("document.activeElement.blur()"); d.evaluate('render()'); d.wait_for_timeout(400); d.screenshot(path=SHOT + '/m05typed.png'); d.click('#md5-s')
    until(d, "[...document.querySelectorAll('#md-body .md-item')].some(x=>/Extension cord/.test(x.textContent)&&x.textContent.includes('North gate <b>x</b>'))", '05 A typed need and place are saved, shown as plain text'); d.evaluate("[...document.querySelectorAll('#md-body .md-item')].find(x=>/Extension cord/.test(x.textContent)).querySelector('[data-done]').click()")
    # 03 roll call by radio
    tab('03'); d.click('#md-body [data-a=go]'); d.wait_for_timeout(300); ok('03 Every station with people is listed', d.locator('#md-body [data-pick]').count() == 4); d.click('#md-body [data-all=S2]'); d.click('#md-body [data-pick=S1]'); d.click('#md-body [data-save=S1]'); ok('03 Saving with no tick is stopped', d.locator('#md-body [data-gone]').count() == 5)
    d.locator('#md-body [data-gone]').nth(1).check(); d.evaluate("render()"); d.wait_for_timeout(500); d.screenshot(path=SHOT + '/m03names.png'); ok('03 A refresh keeps the tick', d.locator('#md-body [data-gone]:checked').count() == 1); d.click('#md-body [data-save=S1]')
    until(d, "/2 of 4/.test(document.getElementById('md-body').textContent) && /1 missing/.test(document.getElementById('md-body').textContent)", '03 2 of 4 called, 1 missing'); d.screenshot(path=SHOT + '/m03.png')
    e2.click('#btn-field'); e2.click('#md-tabs [data-k="03"]'); until(e2, "/1 missing/.test(document.getElementById('md-body').textContent)", '03 The second laptop sees it')
    d.click('#md-body [data-pick=S1]'); ok('03 Change opens it with the tick still on', d.locator('#md-body [data-gone]:checked').count() == 1); d.click('#md-body [data-all=S1]'); until(e2, "!/1 missing/.test(document.getElementById('md-body').textContent) && /2 of 4/.test(document.getElementById('md-body').textContent)", '03 A person who was found: changed to All here on both laptops')
    ok('03 No bar on the phones', f.evaluate("!document.getElementById('md-ban-roll')") and g.evaluate("!document.getElementById('md-ban-roll')")); d.click('#md-body [data-a=end]'); until(d, "!!document.querySelector('#md-body [data-a=go]')", '03 Ended')
    # 06 07 08 09
    tab('06'); ok('06 Time at post: people over 2 hours are marked', d.locator('#md-body .md-tag.a').count() > 0, d.locator('#md-body .md-item').count()); d.screenshot(path=SHOT + '/m06.png'); d.locator('#md-body [data-p]').first.click(); ok('06 A name opens the card', d.is_visible('#modal')); d.keyboard.press('Escape')
    d.evaluate("""async () => { const F = await import('/lib/fb/firebase-firestore.js'), B = await import('/lib/bridge.js'); const day = B.ymd(Date.now()); await F.setDoc(F.doc(B.db,'field','heat-'+day), {kind:'heat',day,to:[day+' all'],at:new Date().toISOString(),temp:32,hum:75,hi:42,level:'Danger',rain:40}); }""")
    tab('09'); until(d, "/42°C/.test(document.getElementById('md-body').textContent) && /Danger/.test(document.getElementById('md-body').textContent)", '09 Heat shows its level'); d.screenshot(path=SHOT + '/m09.png'); ok('09 Heat is on the phone too', '42' in f.inner_text('#md-09'))
    hi = d.evaluate("async () => { const M = await import('/mods/09-heat-and-rain.js'); return [M.heatIndex(32.2,70), M.heatIndex(37.8,60), M.heatIndex(26.7,40), M.levelOf(33)[1], M.levelOf(32)[1], M.levelOf(52)[1]]; }"); ok('09 Heat index matches the US table (90F/70% = 105-106F, 100F/60% = 129F, 80F/40% = 80F)', hi[0] == 41 and hi[1] == 54 and hi[2] == 27 and hi[3:] == ['Extreme caution', 'Caution', 'Extreme danger'], hi)
    tab('07'); d.click('#md-body [data-a=new]'); rep = d.input_value('#md7-t'); print('   ' + rep.replace('\n', '\n   ')); ok('07 Report has numbers and no names', 'On duty now: 45' in rep and 'Pretend' not in rep and '@TEST' not in rep and 'Open: 3' in rep); d.wait_for_timeout(500); ok('07 The report stays while the page refreshes', d.input_value('#md7-t') == rep); d.screenshot(path=SHOT + '/m07.png')
    tab('08'); until(d, "document.querySelectorAll('#md8-l .md-item').length > 60", '08 Log is filled'); d.fill('#md8-q', 'station 3'); d.wait_for_timeout(200); lg = d.inner_text('#md8-l'); ok('08 Search works, with stations and requests in it', 'More people' in lg and 'Active' in lg); d.fill('#md8-q', ''); d.screenshot(path=SHOT + '/m08.png')
    with d.expect_download() as dl: d.click('#md8-c')
    csv = open(dl.value.path(), encoding='utf-8-sig').read(); ok('08 File is saved', csv.startswith('Time,Kind,What,By') and csv.count('\n') > 60, csv.count('\n'))
    # 10 11 01
    ok('10 Who is where lists the stations', 'Station 1' in f.inner_text('#md-10') and 'Station 5' in f.inner_text('#md-10') and 'Nobody there' in f.inner_text('#md-10')); f.evaluate("document.querySelector('#md-10 details[data-c=S1] summary').click()"); f.wait_for_timeout(300); ok('10 Opening a station shows the people', 'Team Leader' in f.inner_text('#md-10')); f.evaluate("document.getElementById('md-10').scrollIntoView()"); f.screenshot(path=SHOT + '/m10.png'); f.evaluate('scrollTo(0,0)'); f.screenshot(path=SHOT + '/m05p.png')
    g.click('nav [data-tab=sync]'); g.check('#md-11 [data-k=night]'); g.check('#md-11 [data-k=big]'); g.wait_for_timeout(200); g.screenshot(path=SHOT + '/m11.png'); ok('11 Night colors and large text are on', g.evaluate("document.documentElement.className") == 'md-night md-big'); g.click('nav [data-tab=scan]'); ok('Other tabs still work', g.is_visible('#tab-scan') and g.is_hidden('#tab-field'))
    f.evaluate("(record('@TEST-110','@TEST-110',Date.now(),'In'), soonSync())"); f.wait_for_function('pending()===0', timeout=20000); g.click('nav [data-tab=sync]'); t = time.time(); g.click('#btn-sync'); until(g, "(data.people||[]).some(p=>p.id==='@TEST-110')", '01 Sync now shows the other phone’s scan at once', ms=8000); print('    %.1f s' % (time.time() - t))
    # turn every module off, one by one, on open pages
    for no, page, gone in [('03', d, "!document.querySelector('#md-tabs [data-k=\"03\"]')"), ('04', f, "!document.getElementById('md-04')"), ('05', d, "!document.querySelector('#md-tabs [data-k=\"05\"]')"), ('06', d, "!document.querySelector('#md-tabs [data-k=\"06\"]')"), ('07', d, "!document.querySelector('#md-tabs [data-k=\"07\"]')"), ('08', d, "!document.querySelector('#md-tabs [data-k=\"08\"]')"), ('09', d, "!document.querySelector('#md-tabs [data-k=\"09\"]')"), ('10', f, "!document.getElementById('nav-field')"), ('11', g, "!document.getElementById('md-11') && !document.documentElement.className"), ('12', hub, "!document.getElementById('md-12')")]:
        switch(no, False); until(page, gone, no + ' turned off: gone from the open page')
    switch('01', False); switch('02', False); d.wait_for_timeout(800); ok('All off: no Field button, panel or bar left', d.evaluate("!document.getElementById('btn-field') && !document.getElementById('md-panel') && !document.querySelector('.md-ban')") and f.evaluate("!document.getElementById('nav-field') && !document.querySelector('.md-ban')"))
    ok('All off: nothing is running', d.evaluate("async()=>(await import('/lib/mods.js')).now().length") == 0 and f.evaluate("async()=>(await import('/lib/mods.js')).now().length") == 0)
    f.click('nav [data-tab=look]'); ok('All off: the scanner works', f.is_visible('#tab-look')); after = hub.evaluate("async () => { const B = await import('/lib/bridge.js'); const t = (await B.dayReport(B.ymd(Date.now()))).times; delete t['@TEST-110']; return JSON.stringify(t); }"); ok('The modules changed no time in and no hours', before == after)
    switch('04', True); until(f, "document.getElementById('nav-field') && !document.getElementById('md-10')", 'One module turned on again comes back alone')
    # a comment, and a broken module
    hub.evaluate("document.querySelector('#modlist li[data-no=\"03\"] details').open=true"); hub.select_option('#modlist li[data-no="03"] select', 'Change it'); hub.fill('#modlist li[data-no="03"] textarea', 'Add the time'); hub.click('#modlist li[data-no="03"] button'); until(hub, "/Change it/.test(document.querySelector('#modlist li[data-no=\"03\"] summary').textContent)", 'Comment is saved'); hub.evaluate("document.getElementById('mods').scrollIntoView()"); hub.screenshot(path=SHOT + '/mlist.png')
    switch('12', True); hub.wait_for_selector('#md-12', timeout=10000); hub.click('#md-12 [data-a=no]'); until(hub, "/is gone/.test(document.querySelector('#md-12 .st').textContent)", '12 Practice day removed', ms=60000)
    left = hub.evaluate("async () => { const B = await import('/lib/bridge.js'); return Object.keys((await B.dayReport(B.ymd(Date.now()))).times); }"); ok('12 Only the real scans are left', sorted(left) == ['@TEST-102', '@TEST-110'], left)
    c, x = device(b, viewport={'width': 390, 'height': 800}); c.route('**/mods/04-*', lambda r: r.fulfill(content_type='text/javascript', body="export function start(){ throw new Error('broken on purpose') }")); x.goto(URL + 'scanner/'); x.wait_for_selector('#gbtn button', timeout=15000); x.wait_for_timeout(3200); x.click('#gbtn button'); until(x, "data && data.roster && data.roster.length>50", 'A broken module does not stop the scanner')
    for n, q in [('start page', hub), ('dashboard', d), ('phone 1', f), ('phone 2', g), ('phone 3', x), ('second laptop', e2)]: ok('No page errors: ' + n, not q.errs, q.errs[:3] or '')
    print('Use:', d.evaluate("localStorage.getItem('tester.use.'+data.date)"), f.evaluate("localStorage.getItem('tester.use.'+data.date)"))
    b.close()
print('FAILED' if ok.bad else 'ALL PASSED', ok.bad)
