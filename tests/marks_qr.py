from start import PRE as pre
exec(pre+'''
    ms=[{'id':'a','t':'danger','x':300.4,'y':400,'n':'Міни; тут~2'},{'id':'b','t':'enemy','x':500,'y':700,'n':''},{'id':'c','t':'stash','x':700,'y':900,'n':'Тайник'}]
    M=lambda g:(g.click('#bnav [data-v=map]'),g.wait_for_timeout(500))
    pl=new('Кіт',faction='Воля',marks=ms); M(pl); print('кнопка',pl.is_visible('#mkSend')); pl.screenshot(path='/tmp/kpk-tests/e1.png'); pl.click('#mkSend'); pl.wait_for_timeout(200); c=pl.evaluate("window.__last"); print(c,pl.inner_text('#mrkT'),'далі',pl.is_visible('#mrkNx')); pl.screenshot(path='/tmp/kpk-tests/e2.png'); pl.click('#mrkOk')
    ld=new('Командир',faction='Воля',leader='Воля',marks=[{'id':'z','t':'point','x':200,'y':200,'n':'Моя'}]); cam(ld,'#navScan' if ld.query_selector('#navScan') else '#bnav [data-v=scan]',c) if 0 else scan(ld,c); ld.wait_for_timeout(500); print('лідер:',ld.inner_text('#mapNote'),[(m['t'],m['n'],m.get('by')) for m in st(ld)['marks']],'кнопка в лідера',ld.is_visible('#mkSend')); ld.screenshot(path='/tmp/kpk-tests/e3.png')
    scan(ld,c); print('повтор:',ld.inner_text('#mapNote'),len(st(ld)['marks']))
    r=ld.evaluate("()=>{const s=document.getElementById('mapSvg'),p=new DOMPoint(300,400).matrixTransform(document.getElementById('mRot').getScreenCTM());return [p.x,p.y]}"); ld.mouse.click(*r); ld.wait_for_timeout(200); print(ld.inner_text('#msheet').replace(chr(10),' / ')); ld.screenshot(path='/tmp/kpk-tests/e4.png')
    x=new('Лис',faction='Долг',leader='Долг'); scan(x,c); print('чужий:',x.inner_text('#res')); y=new('Нік',faction='Воля'); scan(y,c); print('не лідер:',y.inner_text('#res')); scan(y,c[:-1]+'#'); print(y.inner_text('#res'))
    cam(ld,'#leadScan',c) if ld.is_visible('#leadScan') else None
    v=new('Сам',faction='Вільні',marks=ms); M(v); v.click('#mkSend'); print('вільний:',v.inner_text('#mapNote'),v.is_visible('#mrkBox'))
    many=[{'id':str(i),'t':'point','x':10+i*20,'y':30*i,'n':f'Позиція снайпера {i}'} for i in range(40)]; q=new('Багато',360,640,faction='Воля',marks=many); M(q); q.click('#mkSend'); q.screenshot(path='/tmp/kpk-tests/e5.png'); codes=[]
    while 1:
        k=q.evaluate("window.__last")
        if k in codes: break
        codes.append(k); q.click('#mrkNx'); q.wait_for_timeout(80)
    print('кодів',len(codes),max(len(k.encode()) for k in codes)); l2=new('К2',faction='Воля',leader='Воля'); [scan(l2,k) for k in codes]; print('отримано',len(st(l2)['marks']))
    print('читає сканер КПК:',q.evaluate("""async()=>{const im=document.querySelector('#mrkQr img'),n=im.naturalWidth+40,cv=document.createElement('canvas');cv.width=cv.height=n;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n,n);x.drawImage(im,20,20);const d=x.getImageData(0,0,n,n),r=jsQR(d.data,n,n);return r&&r.data.slice(0,40)}""")); w=new('Гор',740,360,faction='Воля',marks=ms); M(w); w.screenshot(path='/tmp/kpk-tests/e6.png')
    o=new('Орг',org=True); o.click('#navGame'); o.click('#gSim'); o.click('#simGo'); o.click('#simTest'); o.wait_for_selector('.srow'); print(o.inner_text('#simRep .card'),o.locator('.srow.bad').all_inner_texts()); print('errors',errs)
''')
