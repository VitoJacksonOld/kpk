from playwright.sync_api import sync_playwright
from start import KEY
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    for role,w,h in (('org',390,844),('trader',390,844),('player',740,360)):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.goto('http://localhost:8766/index.html'); g.wait_for_timeout(300)
        g.evaluate("([r,k])=>{const s=JSON.parse(localStorage.getItem('kpk-mars-demo')||'{}');s.prof=Object.assign(s.prof||{},{cs:'Т',reg:true,locked:true});s.trader=r=='trader';s.marks=[{id:'a',t:'enemy',x:500,y:700,n:''}];localStorage.setItem('kpk-mars-demo',JSON.stringify(s));localStorage.setItem('kpk-swipe-hint','1');if(r=='org')localStorage.setItem('kpk-org-key',k)}",[role,KEY]); g.reload(); g.wait_for_timeout(1000); cd=c.new_cdp_session(g)
        T=lambda t,*P: cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y} for x,y in P]})
        def sw(x0,x1,y,dy=0,ms=14):
            T('touchStart',(x0,y))
            for i in range(1,9): T('touchMove',(x0+(x1-x0)*i/8,y+dy*i/8)); g.wait_for_timeout(ms)
            T('touchEnd'); g.wait_for_timeout(450); return g.evaluate("document.querySelector('.view.on').id.slice(2)")
        L,R,y=w*.35,w*.75,h*.5; M=lambda:(g.click('#bnav [data-v=map]'),g.wait_for_timeout(400)); vb=lambda:g.evaluate("document.getElementById('mapSvg').getAttribute('viewBox')")
        print(role,'справа:',sw(L,R,y),sw(L,R,y),'назад вліво:',sw(R,L,y)); print(role,'увесь ланцюг вліво:',[sw(R,L,y) for _ in range(8)]); print(' назад:',[sw(L,R,y) for _ in range(7)])
        M(); print(' мапа, вертикально:',sw(200,200,y,120),end=' '); g.touchscreen.tap(w*.3,h*.3); g.wait_for_timeout(100); cx=g.evaluate("(()=>{const r=document.querySelector('#mCur g').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); print('курсор тягну:',sw(cx[0],cx[0]+100,cx[1]))
        for _ in range(3): g.click('#mzIn')
        g.wait_for_timeout(150); v=vb(); print(' наближена, посередині:',sw(R,L,y),v!=vb(),end=' '); r=[]
        for _ in range(8): 
            r.append(sw(L,R,y))
            if r[-1]!='map': break
        print('до краю й далі:',r)
        if role=='org': M(); g.click('#mzEd'); g.wait_for_timeout(200); [g.click('#mzOut') for _ in range(5)]; print(' редактор не гортається:',sw(R,L,y))
    print(errs)
