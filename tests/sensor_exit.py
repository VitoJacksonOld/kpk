from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    g=new('Кіт'); 
    for nm,seq in (('сигнал зник зовсім, Bluetooth мовчить',None),('сигнал зник, датчик шле «-»','-')):
        ev(g,"sensMsg('A|1|1|-80');0"); print(nm,'| вхід:',ev(g,'S.place'))
        r=g.evaluate("m=>new Promise(res=>{const t=performance.now(),iv=setInterval(()=>{if(m)__ev(`sensMsg('-')`);if(__ev('S.place')==='clear'){clearInterval(iv);res(Math.round(performance.now()-t))}},m?200:20);setTimeout(()=>res('НЕ ВИЙШОВ'),9000)})",seq); print('  вихід через мс:',r)
    # провал на 1 с не рахується виходом
    print('провал 1 с:',g.evaluate("new Promise(res=>{__ev(`sensMsg('A|1|1|-80')`);let bad=0;const iv=setInterval(()=>{__ev(`sensMsg('-')`);if(__ev('S.place')==='clear')bad++},200);setTimeout(()=>{clearInterval(iv);__ev(`sensMsg('A|1|1|-80')`);res([bad,__ev('S.place')].join(' '))},1000)})"))
    print('слабшає до порога, одразу:',ev(g,"sensMsg('A|1|1|-94');S.place"))
    print('версія',g.inner_text('#ver') if g.locator('#ver').count() else '')
    print('errors',errs)
''')
