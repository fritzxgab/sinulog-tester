# Does the scanner open with the server off, in the engines of Android (Chromium) and iPhone (WebKit)? Run from the repository folder.
import subprocess,time,sys
from playwright.sync_api import sync_playwright
def srv(): 
    s=subprocess.Popen(['python3','-m','http.server','5174','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1.5);return s
with sync_playwright() as p:
    for name in('webkit','chromium'):
        s=srv();b=getattr(p,name).launch();c=b.new_context();pg=c.new_page();pg.on('console',lambda m:print('  console',m.text[:150]) if m.type=='error' else None)
        pg.goto('http://127.0.0.1:5174/scanner/');pg.wait_for_timeout(5000)
        print(name,pg.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();const k=await caches.keys();const n=k.length?(await (await caches.open(k[0])).keys()).length:0;return [r&&r.active&&r.active.state,!!navigator.serviceWorker.controller,k,n]}"))
        pg.reload();pg.wait_for_timeout(1500);print('  controlled after reload',pg.evaluate("!!navigator.serviceWorker.controller"))
        s.kill();s.wait()
        try: pg.reload(timeout=15000);pg.wait_for_timeout(1500);print('  server off: opens =',pg.evaluate("typeof record==='function'"))
        except Exception as e: print('  server off: FAILED',str(e)[:140])
        b.close()
