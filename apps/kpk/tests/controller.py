"""Контролер: псі-хвилі від датчика, захист костюмів, крик, зомбування, база й укриття."""
from start import PRE as pre
exec(pre+r'''
    ev=lambda g,c: g.evaluate("c=>__ev(c)",c)
    SND="window.__s=0;AudioBufferSourceNode.prototype.start=new Proxy(AudioBufferSourceNode.prototype.start,{apply(t,o,a){if(o.buffer.duration>2)window.__s++;return t.apply(o,a)}});window.__p=[];const P=Audio.prototype.play;HTMLMediaElement.prototype.play=function(){if(/controller/.test(this.src))window.__s++;return P.apply(this)};0"
    hit=lambda g,i=1: ev(g,f"sensMsg('P|1|{i}|-93')")
    hp=lambda g: round(ev(g,'S.hp'),1)
    for k in (None,'JACK','STALK','MIL','SCI','EXO'):
        g=new('Кіт',suit={'k':k,'dur':100} if k else None); r=[]
        while not ev(g,'S.dead') and len(r)<20: ev(g,"delete psiAt[1]"); hit(g); r.append(hp(g))
        print(k,'ударів до смерті',len(r),r,'зомбований',ev(g,'S.zombie'),'| костюм',ev(g,'S.suit&&S.suit.dur')); g.context.close()
    g=new('Кіт',suit={'k':'SCI','dur':25}); hit(g); print('зношений науковий 25 %:',hp(g)); g.context.close()
    g=new('Кіт'); g.evaluate("c=>eval(c)",SND); g.mouse.click(5,5); g.wait_for_timeout(400)
    hit(g); print('перша хвиля',hp(g),'напис',g.is_visible('#psiFx'),g.inner_text('#psiFx').replace('\n',' '),'криків',g.evaluate('window.__s')); g.screenshot(path=OUT+'/psi.png')
    for i in range(8): hit(g)
    print('та сама хвиля ще 8 разів',hp(g)); hit(g,2); print('другий контролер',hp(g)); g.wait_for_timeout(2500); print('напис зник',not g.is_visible('#psiFx'))
    g.wait_for_timeout(4000); hit(g); print('наступна хвиля того самого',hp(g),'криків',g.evaluate('window.__s'))
    ev(g,"S.hp=100;delete psiAt[1];sensMsg('R|1|3|-60')"); z=ev(g,'S.place'); hit(g); print('зона не збилась',z,ev(g,'S.place'))
    for m,n in (('B|1|1|-60','своя база'),('B|2|1|-60','чужа база'),('S|1|1|-60','укриття')):
        ev(g,f"sensMsg('{m}');S.hp=80;delete psiAt[1]"); s0=g.evaluate('window.__s'); hit(g); print(n,ev(g,'S.place'),hp(g),'криків',g.evaluate('window.__s')-s0)
    ev(g,"sensMsg('A|1|1|-99');S.hp=20;delete psiAt[1]"); hit(g); g.wait_for_timeout(2600)
    print('смерть:',ev(g,'S.why'),'|',g.inner_text('#dTitle'),'| правила зомбі',g.is_visible('#zombie'),'| підняття',g.is_visible('#reanim')); g.screenshot(path=OUT+'/psi_dead.png')
    s0=g.evaluate('window.__s'); ev(g,"delete psiAt[1]"); hit(g); print('мертвого не чіпає: криків',g.evaluate('window.__s')-s0)
    print(ev(g,"useCode(mk('SCI','x1')).e")); print('костюм у профілі:',ev(g,"S.dead=false;S.suit={k:'SCI',dur:100};draw();[...document.querySelectorAll('#suitPr > div')].map(e=>e.textContent).join(' · ')+' · '+$('suitTx').textContent")); print('errors',errs)
''')
