from start import PRE as pre
exec(pre+'''
    NV="[...document.querySelectorAll('#bnav button')].filter(b=>!b.hidden).map(b=>b.innerText.trim()).join(' ')"; RW="['detRow','trRow','leadRow'].filter(i=>!document.getElementById(i).hidden).join(' ')"
    for nm,k in (('лідер МСОП',dict(faction='МСОП',leader='МСОП')),('лідер Волі',dict(faction='Воля',leader='Воля')),('торговець',dict(trader=True)),('заступник МСОП',dict(faction='МСОП',deputy='МСОП')),('боєць МСОП',dict(faction='МСОП')),('лідер Волі + торговець',dict(faction='Воля',leader='Воля',trader=True))):
        g=new('Х',**k); print(nm,'|',g.evaluate(NV),'| Ще:',g.evaluate(RW))
    for i,(w,h) in enumerate([(390,844),(360,640),(740,360)]):
        L=new('Полковник',w,h,faction='МСОП',leader='МСОП',bal=1000); L.click('#navTrade'); L.click('#goods button >> nth=0'); L.wait_for_timeout(200); L.screenshot(path=f'/tmp/kpk-tests/y{i}.png'); print(w,'кнопки обрізані:',L.evaluate("[...document.querySelectorAll('#bnav button:not([hidden]) span')].filter(e=>e.scrollWidth>e.parentElement.clientWidth).length"))
    # продаж лідером МСОП
    L=new('Полковник',faction='МСОП',leader='МСОП',bal=1000); L.click('#navTrade'); L.click('#goods button >> nth=0'); L.click('#tBill'); L.wait_for_timeout(200); bill=L.evaluate("window.__last"); p=new('Кіт',bal=2000); scan(p,bill); p.click('#payMk'); p.wait_for_timeout(200); pay=p.evaluate("window.__last"); scan(L,pay); print('каса',st(L)['bal'],'сьогодні',(st(L).get('till') or {}).get('sum'))
    L=new('Полковник',faction='МСОП',leader='МСОП'); L.click('.ph .pdots'); L.wait_for_timeout(200); print('особова справа:',L.inner_text('#cardRole')); L.click('#navLead'); print('назад приховано',not L.is_visible('#v-lead .backbar'))
    # роль через QR організатора
    o=new('Орг',org=True); o.evaluate("__ev('cmdMake({t:`R`,r:`lead`,f:6,n:`R-t1`}).then(x=>window.__r=x);0')"); o.wait_for_timeout(400); r=o.evaluate("window.__r"); n=new('Новий'); n.evaluate("c=>{window.__c=c;__ev('scanIn(window.__c)')}",r); n.wait_for_timeout(600); print(n.inner_text('#res').replace(chr(10),' / '),'|',n.evaluate(NV)); o.evaluate("__ev('cmdMake({t:`R`,r:`plain`,n:`R-t2`}).then(x=>window.__r=x);0')"); o.wait_for_timeout(400); scan(n,o.evaluate("window.__r")); n.wait_for_timeout(400); print('роль знято |',n.evaluate(NV)); o.click('#navGame'); print(o.inner_text('#gRoles').split(chr(10))[-6:])
    print('errors',errs)
''')
