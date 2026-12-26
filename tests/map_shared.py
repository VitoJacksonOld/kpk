import json,re
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
U='http://localhost:8766/index.html'; from start import KEY; CFG={}; mode={'ok':True}
def ok(n,c,d=''): print(('OK  ' if c else 'FAIL'),n,d)
def server(route):
    r=route.request
    if not mode['ok']: return route.abort()
    if r.method=='POST':
        b=json.loads(r.post_data); 
        if 'cfg' in b: assert len(json.dumps(b['cfg']))<9000; CFG[b['game']]=b['cfg']
        res={'ok':True,'accepted':[]}
    else: q=parse_qs(urlparse(r.url).query); res={'ok':True,'cfg':CFG.get(q['game'][0])} if 'cfg' in q else {'ok':True,'list':[],'total':0,'cmds':[]}
    route.fulfill(status=200,content_type='application/json',body=json.dumps(res),headers={'Access-Control-Allow-Origin':'*'})
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    class G: pass
    def new(w=390,h=844,org=False,**kw):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); c.route(re.compile('/fonts/'),lambda r:r.abort()); c.route(re.compile('script.google.com'),server)
        g.goto(U); g.wait_for_timeout(300); g.evaluate("""([kw,k])=>{const s=JSON.parse(localStorage.getItem('kpk-mars-demo')||'{}');s.prof=Object.assign(s.prof||{},{cs:'Тест',reg:true,locked:true});Object.assign(s,kw);localStorage.setItem('kpk-mars-demo',JSON.stringify(s));localStorage.setItem('kpk-swipe-hint','1');if(k)localStorage.setItem('kpk-org-key',k);Storage.prototype.setItem=()=>{}}""",[kw,KEY if org else None])
        g.reload(); g.wait_for_timeout(1200); g.click('#bnav [data-v=map]'); g.wait_for_timeout(500); g.cdp=c.new_cdp_session(g); return g
    def T(g,t,*P): g.cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(P)]})
    def tap(g,x,y): T(g,'touchStart',(x,y)); g.wait_for_timeout(50); T(g,'touchEnd'); g.wait_for_timeout(150)
    def drag(g,a,z,n=6):
        T(g,'touchStart',a)
        for i in range(1,n+1): T(g,'touchMove',(a[0]+(z[0]-a[0])*i/n,a[1]+(z[1]-a[1])*i/n)); g.wait_for_timeout(16)
        T(g,'touchEnd'); g.wait_for_timeout(200)
    st=lambda g: g.evaluate("JSON.parse(localStorage.getItem('kpk-mars-demo'))")
    pos=lambda g,sel: g.evaluate("s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width]}",sel)
    note=lambda g: g.inner_text('#mapNote')
    # гравець
    g=new(); ok('гравець без редактора',not g.is_visible('#mzEd') and not g.is_visible('#mkHouse')); tap(g,200,350); print(errs, note(g), g.evaluate("document.elementFromPoint(200,350).outerHTML.slice(0,200)"), g.evaluate("document.getElementById('mapSvg').getAttribute('viewBox')")); g.screenshot(path='/tmp/kpk-tests/b1.png'); c=pos(g,'#mCur g'); ok('центр курсора на дотику',abs(c[0]-200)<1 and abs(c[1]-350)<1,c); print(note(g)); g.screenshot(path='/tmp/kpk-tests/b1.png')
    drag(g,(205,352),(120,300)); ok('курсор тягнеться',abs(pos(g,'#mCur g')[0]-115)<2)
    for i,t in enumerate(['stash','danger','enemy','point']): tap(g,60+i*75,230); g.click(f'[data-mk={t}]'); g.wait_for_timeout(100)
    ok('4 мітки',[m['t'] for m in st(g)['marks']]==['stash','danger','enemy','point']); tap(g,135,230); ok('дотик відкриває налаштування',g.is_visible('#mkName')); g.fill('#mkName','Міни'); g.screenshot(path='/tmp/kpk-tests/b2.png'); g.click('[data-mok]'); g.wait_for_timeout(150); ok('назва',st(g)['marks'][1]['n']=='Міни' and not g.is_visible('#msheet'))
    # компас
    g.evaluate("()=>{const e=new Event('deviceorientationabsolute');e.alpha=270;e.beta=10;e.absolute=true;dispatchEvent(e)}"); g.wait_for_timeout(1500); print('диск при русі на схід (з +8°):',g.get_attribute('#mDial','transform')); g.screenshot(path='/tmp/kpk-tests/b3.png'); g.click('#mComp'); g.wait_for_timeout(300); print(g.inner_text('#msheet').replace(chr(10),' / '))

    def ori(a,b,c): g.evaluate("([a,b,c])=>{const e=new Event('deviceorientationabsolute');e.alpha=a;e.beta=b;e.gamma=c;e.absolute=true;dispatchEvent(e)}",[a,b,c]); return g.inner_text('#cmpV')
    print('лежить на північ',ori(0,0,0),'| нахил вбік',ori(0,5,30),'| 60°',ori(0,60,0),'| вертикально',ori(0,89,0),'| за вертикаль',ori(0,100,0),'| захід',ori(90,30,0),'| стрибок gimbal',ori(200,90,160))
    ori(352,10,0); g.click('[data-cn]'); g.wait_for_timeout(100); print('після «Тут північ»',ori(352,10,0),st(g)['compOff']); g.click('[data-cr]'); tap(g,300,150); ok('картка закрилась',not g.is_visible('#msheet'))
    # поворот двома пальцями
    import math
    tap(g,200,350); g.screenshot(path='/tmp/kpk-tests/d1.png')
    def twist(g,cx,cy,r,a0,a1,r2=None,n=14):
        r2=r2 or r; P=lambda a,q:[(cx+q*math.cos(math.radians(a)),cy+q*math.sin(math.radians(a))),(cx-q*math.cos(math.radians(a)),cy-q*math.sin(math.radians(a)))]
        p=P(a0,r); T(g,'touchStart',p[0]); T(g,'touchStart',*p)
        for i in range(1,n+1): T(g,'touchMove',*P(a0+(a1-a0)*i/n,r+(r2-r)*i/n)); g.wait_for_timeout(16)
        T(g,'touchEnd'); g.wait_for_timeout(200)
    rot=lambda: g.get_attribute('#mRot','transform')
    q0=pos(g,'#mCur g'); twist(g,200,350,60,0,70,110); print('поворот:',rot()); ok('точка між пальцями на місці',abs(pos(g,'#mCur g')[0]-200)<3 and abs(pos(g,'#mCur g')[1]-350)<3,pos(g,'#mCur g')); g.screenshot(path='/tmp/kpk-tests/d2.png')
    tap(g,150,450); c=pos(g,'#mCur g'); ok('курсор під пальцем на повернутій',abs(c[0]-150)<1 and abs(c[1]-450)<1,c); drag(g,(150,450),(250,400)); c=pos(g,'#mCur g'); ok('тягнеться рівно',abs(c[0]-250)<2 and abs(c[1]-400)<2,c)
    drag(g,(100,250),(160,300)); c=pos(g,'#mCur g'); ok('мапа їде за пальцем',abs(c[0]-310)<3 and abs(c[1]-450)<3,c); n=len(st(g)['marks']); g.click('[data-mk=enemy]'); g.wait_for_timeout(150); c=len(st(g)['marks']); ok('мітка',c==n+1); tap(g,310,450); ok('дотик до мітки на повернутій',g.is_visible('#mkName')); g.click('[data-mdel]')
    # перетягування з меню
    bb=pos(g,'[data-mk=danger]'); T(g,'touchStart',(bb[0],bb[1]))
    for i in range(1,11): T(g,'touchMove',(bb[0]+(180-bb[0])*i/10,bb[1]+(400-bb[1])*i/10)); g.wait_for_timeout(16)
    g.wait_for_timeout(100); ok('значок летить над пальцем',g.is_visible('#mGhost')); print(note(g)); g.screenshot(path='/tmp/kpk-tests/d3.png'); T(g,'touchEnd'); g.wait_for_timeout(200); ms=st(g)['marks']; ok('поставлено перетягуванням',len(ms)==n+1 and ms[-1]['t']=='danger' and not g.is_visible('#mGhost')); tap(g,180,356); ok('стоїть там, де відпустив',g.is_visible('#mkName')); g.click('[data-mok]')
    drag(g,(bb[0],bb[1]),(bb[0]+80,bb[1]+20)); ok('повз мапу — нічого',len(st(g)['marks'])==n+1); T(g,'touchStart',(bb[0],bb[1])); T(g,'touchEnd'); g.wait_for_timeout(100); print(note(g))
    g.click('#mzN'); g.wait_for_timeout(200); ok('північ вгору',not rot()); g.screenshot(path='/tmp/kpk-tests/d4.png')
    # торговець
    t=new(trader=True); t.click('#navTrade'); t.wait_for_timeout(200); t.click('[data-go2]'); t.wait_for_timeout(200); t.fill('#amt','250'); b=pos(t,'#amt'); ok('поле вгорі',b[1]<260,b); t.screenshot(path='/tmp/kpk-tests/d5.png')
    t.click('#tAdd'); ok('сума додана',t.inner_text('#tTot')=='250 ₴'); t.click('[data-tt=price]'); 
    t.evaluate("()=>{Object.defineProperty(visualViewport,'height',{get:()=>window.__h||innerHeight});}"); t.locator('[data-pp2="10"]').focus(); t.evaluate("()=>{window.__h=500;visualViewport.dispatchEvent(new Event('resize'))}"); t.wait_for_timeout(300); print('прайс, останнє поле над клавіатурою:',pos(t,'[data-pp2="10"]')); t.evaluate("()=>{window.__h=0;document.activeElement.blur();visualViewport.dispatchEvent(new Event('resize'))}"); t.wait_for_timeout(200); print('відступ прибрано',repr(t.evaluate("document.getElementById('v-trade').style.paddingBottom")))
    print(errs)
