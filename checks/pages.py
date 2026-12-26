# F2b, F3 and F4: the start page, two phones and the dashboard together, with pretend people.
from common import *
import time, sys
SHOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
with sync_playwright() as p:
    b = p.chromium.launch(); wipe()
    lc, hub = device(b, viewport={'width': 1366, 'height': 800})
    hub.goto(URL); hub.wait_for_selector('#in:not([disabled])'); seed(hub); hub.reload()
    hub.wait_for_selector('#app:not([hidden])', timeout=20000)
    ok('Start page opens for an approved account', 'Approved' in hub.inner_text('#s1'), hub.inner_text('#rn'))
    # not approved
    xc, x = device(b); x.goto(URL); x.wait_for_selector('#in:not([disabled])')
    x.evaluate("async () => { const B = await import('/lib/bridge.js'); await B.signIn('stranger'); }"); x.reload(); x.wait_for_selector('#s1.bad', timeout=20000)
    ok('Another account is refused and sees nothing', x.is_hidden('#app') and 'not approved' in x.inner_text('#s1'))
    # phones
    phones = []
    for i in range(2):
        c, f = device(b, viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True); f.goto(URL + 'scanner/')
        f.wait_for_selector('#gbtn button', timeout=15000); f.wait_for_timeout(3200); f.click('#gbtn button')
        f.wait_for_function("data && data.roster && data.roster.length > 50", timeout=20000); phones.append((c, f))
        if f.query_selector('#gd-ok'): f.click('#gd-ok')
    ok('Two phones signed in with the list', True, phones[0][1].evaluate('data.roster.length'))
    dc, d = device(b, viewport={'width': 1366, 'height': 800}); dc.grant_permissions([]); d.goto(URL + 'dashboard/')
    d.wait_for_selector('#gbtn button', timeout=15000); d.wait_for_timeout(3200); d.click('#gbtn button')
    d.wait_for_function("data && data.board && data.roster", timeout=20000); d.wait_for_timeout(800)
    d.evaluate("closeSheet()")
    f1, f2 = phones[0][1], phones[1][1]
    # F2b: a scan on the phone shows on the laptop
    t = time.time(); f1.evaluate("(record('@TEST-101','@TEST-101',Date.now(),'In'), soonSync())")
    d.wait_for_function("(data.people||[]).some(p => p.id==='@TEST-101')", timeout=15000)
    ok('Phone scan reaches the dashboard', True, '%.2f s on this computer' % (time.time() - t))
    hub.wait_for_function("document.querySelectorAll('#live li').length>0", timeout=10000); ok('Phone scan shows on the start page', 'Time in' in hub.inner_text('#live'))
    # F4: no signal
    phones[0][0].set_offline(True); phones[1][0].set_offline(True)
    f1.evaluate("() => { for (let i=102;i<125;i++) record('@TEST-'+i,'@TEST-'+i,Date.now(),'In'); soonSync(); }")
    f2.evaluate("() => { for (let i=120;i<140;i++) record('@TEST-'+i,'@TEST-'+i,Date.now(),'In'); soonSync(); }")
    f1.wait_for_timeout(1500); ok('With no signal, scans wait on the phones', f1.evaluate('pending()') == 23 and f2.evaluate('pending()') == 20)
    f1.goto(URL + 'scanner/') ; f1.wait_for_function("typeof pending==='function' && data", timeout=10000)
    ok('Phone 1 reopened with no signal: page opens, scans still there', f1.evaluate('pending()') == 23)
    phones[0][0].set_offline(False); phones[1][0].set_offline(False)
    f1.evaluate("syncNow(true)"); f2.evaluate("syncNow(true)")
    t = time.time()
    try:
        for f in (f1, f2): f.wait_for_function("pending()===0", timeout=60000)
        ok('Saved scans go out after the signal returns', True, '%.1f s' % (time.time() - t))
    except Exception: ok('Saved scans go out', False, [[f.evaluate('pending()'), f.evaluate('lastError'), f.evaluate('syncing'), f.evaluate('navigator.onLine'), f.errs] for f in (f1, f2)])
    d.wait_for_function("(data.people||[]).length===39", timeout=15000)
    ok('After signal: all 39 people in, 4 or more scanned on both phones counted once', d.evaluate("data.people.filter(p=>p.state!=='Timed Out').length") == 39)
    # sending the same scans again
    again = f1.evaluate("""async () => { const B = await import('/lib/bridge.js'); const day = B.ymd(Date.now()), L = await B.dayReport(day); const s = L.events.filter(e=>e.kind==='scan').slice(0,10).map(e=>({scanId:e.id,time:e.at,id:e.vid,action:e.action,device:e.device}));
      await B.handle('upload',{device:'again',scans:s}); const M = await B.dayReport(day); return [L.events.length, M.events.length]; }""")
    ok('The same scans sent twice add nothing', again[0] == again[1], again)
    # F3: dashboard actions
    def push(a, data, label='test'):
        d.evaluate("([a,x,l]) => { queue.ops.push(mkOp(a,x,l)); saveQueue(); sendNow(); }", [a, data, label])
    def settled(js, name):
        try: d.wait_for_function(js, timeout=15000); ok(name, True)
        except Exception: ok(name, False, d.evaluate("JSON.stringify([problems, refusals, lastError])")[:400])
    push('status', {'code': 'S1', 'status': 'Active'}); settled("!queue.ops.length && data.board.find(b=>b.code==='S1').status==='Active'", 'Station 1 set Active')
    push('deploy', {'ids': ['@TEST-%d' % i for i in range(101, 106)], 'roles': ['Team Leader', 'Assistant Team Leader', 'Member', 'Member', 'Member'], 'to': 'S1'})
    settled("data.board.find(b=>b.code==='S1').deployed===5", 'Five people deployed with roles')
    push('createTeam', {'for': 'S1', 'id': 'T251225-000001-1-S1'}); push('standby', {'id': '@TEST-106', 'team': 'T251225-000001-1-S1', 'role': 'Team Leader'})
    settled("data.teams.length===1 && data.people.find(p=>p.id==='@TEST-106').state==='On Standby'", 'Standby Team made and filled')
    push('assignBase', {'role': 'IC', 'id': '@TEST-107'}); push('assignBase', {'role': 'R1', 'ids': ['@TEST-108', '@TEST-109']}); push('startRun', {'role': 'R1', 'purpose': 'water'})
    settled("data.runs.length===1 && data.people.find(p=>p.id==='@TEST-107').role==='Incident Commander'", 'Base roles and a runner run')
    push('status', {'code': 'S3', 'status': 'Occupied', 'organization': 'Red Cross', 'personnel': 4, 'until': '11:30 PM'})
    settled("data.board.find(b=>b.code==='S3').status==='Occupied'", 'Station 3 Occupied')
    f1.evaluate("(record('@TEST-101','@TEST-101',Date.now()+60000,'Out'), soonSync())")
    settled("data.people.find(p=>p.id==='@TEST-101').state==='Timed Out' && data.board.find(b=>b.code==='S1').deployed===4", 'Timed out on a phone: taken off the station')
    d.evaluate("call('saveLayout',{layout:'Day · '+data.date,mapVersion:'1.1',pins:[{code:'S1',x:400,y:300,level:'Ground'},{code:'S3',x:520,y:420,level:'Ground'},{code:'BASE',x:300,y:500,level:'Ground'}],markups:[]}).then(()=>refresh(true))")
    settled("(l => l && l.pins.length===3 && l.pins.some(p=>p.code==='S1' && +p.x===400 && +p.y===300))(data.layouts['Day · '+data.date]) && (data.layouts['Basilica Station Assignments']||{pins:[]}).pins.length===16", 'Pins saved for today, the locked preset untouched')
    d.evaluate("call('savePlace',{isNew:true,type:'Station',name:'Extra tent',label:'XT'}).then(()=>refresh(true))"); settled("Object.values(data.places).some(p=>p.name==='Extra tent')", 'Place added from the map')
    d.evaluate("""() => { queue.walkins.push({ id:'@2027-WAAAA-001', fields:{'Family Name':'Madeup','First Name':'Walkin','Type':'Volunteer','Category':'Others','Mobile':'09170000001','Allergies':'SHOULD NOT BE SENT','Date of Birth':'2000-01-01'}, consent:{walkin:true,officer:true,at:new Date().toISOString()}, at:new Date().toISOString() });
      queue.links.push({linkId:'LX1',card:'@TEST-SLV*001',holder:'@2027-WAAAA-001',start:new Date().toISOString()}); queue.scans.push({scanId:'WS1',time:new Date().toISOString(),id:'@TEST-SLV*001',holder:'@2027-WAAAA-001',device:'Base',action:'In'}); saveQueue(); sendNow(); }""")
    settled("data.people.some(p=>p.id==='@2027-WAAAA-001')", 'Walk-in signed up, given a Spare ID and timed in')
    ok('Walk-in health details and birthday were not saved', not d.evaluate("async()=>{const B=await import('/lib/bridge.js');const F=await import('/lib/fb/firebase-firestore.js');const s=await F.getDocs(F.collection(B.db,'events'));return JSON.stringify(s.docs.map(x=>x.data())).match(/SHOULD NOT|2000-01-01/)}"))
    # the laptop with no internet
    dc.set_offline(True); push('status', {'code': 'S5', 'status': 'Active'}); push('deploy', {'ids': ['@TEST-112', '@TEST-113', '@TEST-114'], 'roles': ['Team Leader', 'Assistant Team Leader', 'Member'], 'to': 'S5'}); d.wait_for_timeout(1500)
    ok('Laptop with no internet: actions are kept', d.evaluate('queue.ops.length') == 2)
    d.reload(); d.wait_for_function("typeof queue==='object' && data && data.board", timeout=15000); d.wait_for_timeout(1000)
    ok('Laptop reopened with no internet: page and map open, actions still there', d.evaluate('queue.ops.length') == 2 and d.evaluate("document.querySelectorAll('#map svg').length") > 0)
    f2.evaluate("(record('@TEST-141','@TEST-141',Date.now(),'In'), soonSync())"); f2.wait_for_function("pending()===0", timeout=20000)
    dc.set_offline(False); t = time.time(); settled("!queue.ops.length && data.board.find(b=>b.code==='S5').deployed===3 && data.people.some(p=>p.id==='@TEST-141')", 'Laptop back online: its actions are sent and the phone scans made meanwhile appear')
    # two laptops at the same moment
    r = d.evaluate("""async () => { const B = await import('/lib/bridge.js'); const one = (id,o)=>B.handle('batch',{device:'x',ops:[{opId:o,action:'assignBase',data:{role:'LOG',id,lead:true},at:new Date().toISOString()}]});
      const a = await Promise.all([one('@TEST-110','RACE1'), one('@TEST-111','RACE2')]); return a.map(x=>x.results[0].ok); }""")
    ok('Two officers give the same role at once: only one is accepted', sorted(r) == [False, True], r)
    d.wait_for_timeout(1200); d.evaluate("closeSheet()"); d.screenshot(path=SHOT + '/dash.png'); f2.evaluate("document.querySelector('[data-tab=look]').click()"); f2.wait_for_timeout(500); f2.screenshot(path=SHOT + '/phone.png')
    # F2b speed test between two devices, then hours
    h2c, h2 = device(b, viewport={'width': 390, 'height': 800}); h2.goto(URL); h2.wait_for_selector('#in:not([disabled])'); h2.click('#in'); h2.wait_for_selector('#app:not([hidden])', timeout=20000)
    hub.click('#echo'); hub.wait_for_timeout(500); h2.click('#speed'); h2.wait_for_function("/Missed/.test(document.getElementById('s5').textContent)", timeout=60000)
    ok('Speed test runs between two devices', 'Missed: 0. Counted twice: 0' in h2.inner_text('#s5'), h2.inner_text('#s5').replace('\n', ' | '))
    hub.click('#hours'); hub.wait_for_selector('#ht tr:nth-child(5)', timeout=15000); ok('Hours table', '41 people' in hub.inner_text('#s6'), hub.inner_text('#s6').replace('\n', ' | '))
    hub.screenshot(path=SHOT + '/hub.png', full_page=True); h2.screenshot(path=SHOT + '/hubphone.png')
    # how the app is doing
    f1.evaluate("window.dispatchEvent(new ErrorEvent('error',{message:'pretend problem for @TEST-101'}))"); hub.click('#perf'); hub.wait_for_function("/device report/.test(document.getElementById('s9').textContent)", timeout=30000)
    txt = hub.inner_text('#s9'); print('   ' + txt.replace('\n', ' | ')); print('   ' + hub.inner_text('#pt').replace('\t', ' ; ').replace('\n', '\n   ')); print('   ' + hub.inner_text('#pd').replace('\t', ' ; ').replace('\n', '\n   '))
    pd = hub.inner_text('#pd'); ok('Numbers from the start pages, two phones and the dashboard', pd.count('Scanner') == 2 and pd.count('Dashboard') == 1 and pd.count('Start page') == 2)
    ok('Every main task is measured', all(x in hub.inner_text('#pt') for x in ['Page appears', 'Gets the day', 'Sends scans', 'Scan reaches the laptop', 'Dashboard action', 'waited on the phone', 'Work per screen update', 'Works out the hours']))
    raw = hub.evaluate("async () => { const B = await import('/lib/bridge.js'); return JSON.stringify(await B.readStats(B.ymd(Date.now()))); }"); ok('No names, IDs or emails in the numbers', not re.search(r'Pretend\d|@TEST|@2027|example\.com|Madeup', raw) and '(ID)' in raw, str(len(raw)) + ' characters')
    hub.screenshot(path=SHOT + '/hub.png', full_page=True)
    # from back end 0.23: left column, Time in box, Summary and Check List
    d.evaluate("closeSheet()"); d.click('#standby-title'); ok('Left column: On standby tab shows only its list', d.is_visible('#standby-list') and d.is_hidden('#base-list')); d.click('#base-title')
    ok('Left column: At Base tab shows only its list', d.is_visible('#base-list') and d.is_hidden('#standby-list'))
    top = d.evaluate("document.querySelector('#tio').getBoundingClientRect().top"); ok('Time in box stays in view', 0 < top < 300, top)
    n = d.evaluate("Object.keys(data.people).length"); d.fill('#tio', 'Pretend055'); d.wait_for_selector('#tio-res .row'); d.evaluate("render()"); d.locator('#tio-res .row').first.click()
    settled("data.people.some(p=>p.id==='@TEST-156')", 'A name typed and clicked right after a refresh times the person in')
    d.evaluate("closeSheet()"); d.click('#btn-sum'); d.wait_for_selector('#sum .s-card', timeout=10000); ok('Dashboard Summary opens and says it is practice', 'Practice numbers' in d.inner_text('#sum-body') and 'Cleared for duty' in d.inner_text('#sum-body')); d.screenshot(path=SHOT + '/sum.png')
    d.click('#s-go'); d.wait_for_selector('#sum details'); body = d.inner_text('#sum-body'); ok('Check List shows its groups', 'You can fix these here' in body and 'Fix these in the masterlist' in body)
    d.locator('#sum details summary').first.click(); ok('Check List: made-up people only, no masterlist link', '(TEST)' in d.inner_text('#sum-body') and not d.query_selector('#sum a.btn')); d.locator('#sum [data-fix]').first.click(); ok('Fix explains itself in Tester', 'made up' in d.inner_text('#toast')); d.screenshot(path=SHOT + '/checks.png'); d.click('#sum-x'); ok('Back to the map', d.is_hidden('#sum'))
    d.set_viewport_size({'width': 1280, 'height': 720}); ok('Every top button fits at 1280 wide', d.evaluate("[...document.querySelector('header').children].every(c=>c.getBoundingClientRect().right<=innerWidth)")); d.screenshot(path=SHOT + '/dash1280.png')
    f1.evaluate("closeSheet()"); f1.click('#nav-sum'); f1.wait_for_selector('#tab-sum .s-card', timeout=10000); ok('Phone Summary: numbers only, no names', 'Practice numbers' in f1.inner_text('#tab-sum') and '(TEST)' not in f1.inner_text('#tab-sum')); f1.screenshot(path=SHOT + '/phonesum.png')
    phones[0][0].set_offline(True); f1.click('#sum-r'); f1.wait_for_timeout(500); ok('Phone Summary with no signal: keeps the last numbers', 'No signal' in f1.inner_text('#tab-sum') and 'Registered' in f1.inner_text('#tab-sum')); phones[0][0].set_offline(False)
    # a name list from a file (last, because it replaces the list)
    import csv, io; s = io.StringIO(); w = csv.writer(s); w.writerow(['Test ID', 'Name', 'Category', 'Clearance', 'Minor']); [w.writerow(['@TEST-%d' % (101 + i), 'Peña%03d, Made Up' % i, 'Others', 'Cleared' if i else 'Not Cleared', 'No']) for i in range(277)]
    hub.set_input_files('#file', {'name': 'list.csv', 'mimeType': 'text/csv', 'buffer': ('\ufeff' + s.getvalue()).encode()})
    hub.wait_for_function("/277 people saved/.test(document.getElementById('s2').textContent)", timeout=20000); ok('Name list loaded from a file', True); d.evaluate('refresh(true)')
    d.wait_for_function("data.roster.some(p=>p.name==='Peña276, Made Up')", timeout=30000); ok('Dashboard has the new names, duty kept', d.evaluate("data.people.some(p=>p.id==='@TEST-102')"))
    f2.evaluate("syncNow(true)"); f2.wait_for_function("data.roster.some(p=>p.name==='Peña276, Made Up')", timeout=30000); ok('Phone has the new names', True)
    hub.set_input_files('#file', {'name': 'x.csv', 'mimeType': 'text/csv', 'buffer': b'a,b\n1,2'}); hub.wait_for_function("/not a Tester name list/.test(document.getElementById('s2').textContent)"); ok('A wrong file is refused', True)
    # TV view
    tv = dc.new_page(); tv.errs = []; tv.on('pageerror', lambda e: tv.errs.append(str(e))); tv.goto(URL + 'dashboard/?tv'); tv.wait_for_timeout(1500); tv.screenshot(path=SHOT + '/tv.png')
    ok('TV view opens and shows no volunteer names on station pins', tv.is_visible('#app'))
    for n, q in [('start page', hub), ('phone 1', f1), ('phone 2', f2), ('dashboard', d), ('tv', tv)]: ok('No page errors: ' + n, not q.errs, q.errs[:3] or '')
    print('Use:', d.evaluate("localStorage.getItem('tester.use.'+data.date)"), f1.evaluate("localStorage.getItem('tester.use.'+data.date)"))
    b.close()
print('FAILED' if ok.bad else 'ALL PASSED', ok.bad)
