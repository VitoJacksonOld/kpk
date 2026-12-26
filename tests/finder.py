from start import PRE as pre
exec(pre+'''
    p1=new('Гравець',night=True); p1.screenshot(path='/tmp/kpk-tests/w0.png'); print('гравець: клас night',p1.evaluate("scr.classList.contains('night')")); p1.evaluate("__ev('tab(\\"find\\")')"); print('гравець у пошук не потрапляє:',p1.evaluate("document.querySelector('.view.on').id"))
    HD="([h])=>{const e=new Event('deviceorientationabsolute');Object.assign(e,{absolute:true,alpha:((360-h+8)%360+360)%360,beta:20,gamma:0});dispatchEvent(e)}"
    def spin(g,brg,amp,noise,k='A|2|3',turns=1.0,step=6,base=-66,wait=12):
        import random,math
        for i in range(int(360*turns/step)):
            h=(40+i*step)%360; g.evaluate(HD,[h]); r=base+amp*math.cos(math.radians(h-brg))+random.gauss(0,noise); g.evaluate("m=>{window.__m=m;__ev('sensMsg(window.__m)')}",f"{k}|{round(r)}"); g.wait_for_timeout(wait)
        return h
    import re as r2
    for w,h in ((390,844),(740,360)):
        o=new('Орг',w,h,org=True); o.click('#navGame'); o.click('#gFind'); o.wait_for_timeout(300); print(w,o.inner_text('#fT'),'| кнопка',o.is_visible('#fConn')); o.screenshot(path=f'/tmp/kpk-tests/f{w}a.png')
        o.evaluate("__ev('sensDev={gatt:{connected:true}};sensWant=true;0')"); hd=spin(o,250,7,2.5,turns=.5); o.wait_for_timeout(600); print(o.inner_text('#fT')); o.screenshot(path=f'/tmp/kpk-tests/f{w}b.png')
        for brg,amp,ns in ((250,7,2.5),(90,4,3),(10,3,2),(0,.3,3)):
            o.click('#fNew') if o.is_visible('#fNew') else 0; hd=spin(o,brg,amp,ns); o.wait_for_timeout(700)
            print(' справжній',brg,'знайдено',o.evaluate("__ev('JSON.stringify([fB[fSel].brg&&Math.round(fB[fSel].brg),fB[fSel].flat])')"),'|',o.inner_text('#fT'),'|',o.inner_text('#fS'),'| курс',hd,o.evaluate("document.getElementById('fArr').getAttribute('transform')"))
            if brg==250: o.screenshot(path=f'/tmp/kpk-tests/f{w}c.png')
        spin(o,0,1,1,k='B|4|7',turns=.1); o.evaluate("__ev('sensMsg(\\"A|3|9|-30\\");sensMsg(\\"A|3|9|-30\\")')"); o.wait_for_timeout(600); print(' список',o.locator('.fli').all_inner_texts(),'місце',st(o)['place'],'мертвий',st(o)['dead']); o.click('.fli >> nth=1'); print(' обрано',o.inner_text('.fli.on')); print(' прокрутка',o.evaluate("(()=>{const v=document.getElementById('v-find');return [v.scrollHeight-v.clientHeight,v.scrollWidth-v.clientWidth]})()"))
        o.click('#v-find .backbar button'); print(' назад',o.evaluate("document.querySelector('.view.on').id"))
    print('errors',errs)
''')
