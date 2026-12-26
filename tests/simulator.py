import json,time
from playwright.sync_api import sync_playwright
U='http://localhost:8766/index.html'
from start import KEY
def st(pg): return json.loads(pg.evaluate("localStorage.getItem('kpk-mars-demo')"))
def setup(pg,org=False,**kw):
    pg.goto(U); pg.wait_for_timeout(500)
    pg.evaluate("""([kw,k])=>{const s=JSON.parse(localStorage.getItem('kpk-mars-demo')||'{}');s.prof=Object.assign(s.prof||{},{cs:'Тест',reg:true,locked:true});Object.assign(s,kw);localStorage.setItem('kpk-mars-demo',JSON.stringify(s));if(k)localStorage.setItem('kpk-org-key',k);Storage.prototype.setItem=()=>{}}""",[kw,KEY if org else None])
    pg.reload(); pg.wait_for_timeout(1300)
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def new(w=390,h=844):
        pg=b.new_context(viewport={'width':w,'height':h}).new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:(errs.append('dialog '+d.message),d.accept())); return pg
    # гравець
    pg=new(); setup(pg); print('player: nav Гра', pg.is_visible('#navGame'), '| sim words visible', pg.locator('text=Симулятор').filter(visible=True).count(), '| demo', pg.locator('text=Демо').count())
    a=st(pg); pg.wait_for_timeout(4000); z=st(pg); print('no config: +',z['t']-a['t'],'s per ~4 s, speed',z['speed'])
    pg.click('#bnav [data-v=more]'); pg.click('[data-go=rate]'); print(pg.text_content('#ptsHint'))
    # організатор
    pg=new(); setup(pg,True,bal=777,hp=63,theme='orb',faction='Воля')
    pg.click('#navGame'); pg.screenshot(path='/tmp/kpk-tests/s1.png'); pg.click('#gSim'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/kpk-tests/s2.png')
    pg.click('#simGo'); pg.wait_for_timeout(300); print('sim', st(pg)['sim'], st(pg)['bal'], st(pg)['hp'], st(pg)['faction'])
    pg.screenshot(path='/tmp/kpk-tests/s3.png')
    t=time.time(); pg.click('#simTest'); pg.wait_for_selector('.srow',timeout=30000); print('selftest s',round(time.time()-t,1)); print(pg.inner_text('#simRep'))
    pg.evaluate("document.querySelector('#simRep').scrollIntoView()"); pg.screenshot(path='/tmp/kpk-tests/s4.png')
    pg.click('[data-sp=anomMid]'); pg.click('[data-sx="10"]'); pg.wait_for_timeout(2500); print('anomMid x10', pg.inner_text('#simSt').replace('\n',' '))
    pg.evaluate("document.querySelector('#simPl').scrollIntoView()"); pg.wait_for_timeout(100); pg.screenshot(path='/tmp/kpk-tests/s5.png')
    pg.click('#bnav [data-v=state]'); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/kpk-tests/s6.png'); print('strip:', pg.text_content('#sensWarn'))
    pg.click('#sensWarn'); pg.click('[data-sp=anomNear]'); pg.wait_for_timeout(300); print('near', pg.inner_text('#simSt').replace('\n',' '), 'dead overlay in sim', pg.is_visible('#dead'))
    pg.wait_for_timeout(1200); pg.click('#bnav [data-v=state]'); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/kpk-tests/s7.png'); pg.click('#dSim'); 
    pg.click('[data-sp=clear]'); pg.click('text=Оживити'); print(pg.inner_text('#simRes'))
    pg.click('#simEm >> text=Почати зараз'); pg.click('[data-sx="1"]'); pg.click('#bnav [data-v=state]'); pg.wait_for_timeout(1200); print('emi card:', pg.inner_text('#emiCard')); pg.screenshot(path='/tmp/kpk-tests/s8.png')
    pg.reload(); pg.wait_for_timeout(1300); print('after reload sim', st(pg)['sim'])
    pg.click('#navGame'); pg.click('#gSim'); 
    for lab in ['Чарка горілки','Екзоскелет']: pg.click(f'#simCo >> text={lab}'); pg.wait_for_timeout(200); print(lab,'->',pg.inner_text('#simRes').replace('\n',' / ')) if pg.is_visible('#simRes') else print(lab,'-> перейшов'); 
    pg.click('#sensWarn') if pg.is_visible('#sensWarn') else None
    pg.evaluate("document.querySelector('#simCo').scrollIntoView()"); pg.screenshot(path='/tmp/kpk-tests/s9.png')
    pg.click('#simEnd'); pg.wait_for_timeout(1500); s=st(pg); print('restored', s['sim'], s['bal'], round(s['hp']), s['faction'], 'suit', s['suit'], 'vodka', s['vodkaUntil'], 'snap', pg.evaluate("localStorage.getItem('kpk-sim-snap')"))
    # нова доба
    now=int(time.time()); mid=pg.evaluate("(()=>{const d=new Date();d.setHours(0,0,0,0);return d/1000})()")
    for lab,vu,exp in [('випито вчора о 22:59',82740+600,0),]:
        pg=new(); setup(pg,game={'st':'run','seq':0,'id':'auto','a':mid-86400,'p':0,'q':0},t=82740,vodkaUntil=vu); s=st(pg); print(lab,'vodkaUntil-t', s['vodkaUntil']-s['t'], 'chip', pg.locator('.chip').count())
    # чужий у симулятор
    pg=new(); setup(pg,sim=True); print('player with sim flag ->', st(pg)['sim'])
    for w,h in [(360,640),(740,360),(1280,800)]:
        pg=new(w,h); setup(pg,True); pg.click('#navGame'); pg.click('#gSim'); pg.click('#simGo'); pg.wait_for_timeout(200); pg.screenshot(path=f'/tmp/kpk-tests/sz_{w}.png'); print(w,h,'h-overflow',pg.evaluate("(()=>{const v=document.getElementById('v-sim');return v.scrollWidth-v.clientWidth})()"))
    print('errors',errs)
