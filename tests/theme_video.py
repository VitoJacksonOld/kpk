from start import PRE as pre
exec(pre+'''
    VS="(()=>{const v=bkVid;return JSON.stringify([v.hidden,v.dataset.f,v.readyState,v.paused,v.error&&v.error.code])})()"
    for i,(w,h) in enumerate([(390,844),(360,640),(740,360)]):
        g=new('Кіт',w,h,theme='duga',bal=12500); g.wait_for_timeout(1500); print(w,g.evaluate(VS)); g.screenshot(path=f'/tmp/kpk-tests/v{i}.png')
    g=new('Кіт',theme='duga'); g.wait_for_timeout(1000); n=g.evaluate("caches.open('kpk-media').then(c=>c.keys()).then(k=>k.map(x=>x.url))"); print('у кеші',n)
    for t in ('orb','les','duga'): g.evaluate("t=>{window.__c=t;__ev('S.theme=window.__c;applyTheme();draw();0')}",t); g.wait_for_timeout(1000); print(t,g.evaluate(VS))
    print('errors',errs)
''')
