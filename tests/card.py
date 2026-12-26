from start import PRE as pre
exec(pre+'''
    PR={'cs':'Старий Шуруп','reg':True,'locked':True,'avatar':'a1','spec':'Провідник','from':'Колишній військовий з Житомира','bio':'Шукаю брата, який зник біля старої водокачки. Гроші не головне.'}
    V="(()=>{const v=document.querySelector('.view.on');return [v.scrollHeight-v.clientHeight,v.scrollWidth-v.clientWidth]})()"; IDV="document.querySelector('.view.on').id"
    for i,(w,h,t,f,k) in enumerate([(390,844,'les','Воля',{'leader':'Воля','prof':PR,'deaths':2}),(390,844,'dolg','Долг',{'trader':True}),(390,844,'std','Вільні',{}),(360,640,'azs','Воля',{'prof':PR}),(740,360,'vilni','Вільні',{'prof':PR})]):
        g=new('Старий Шуруп',w,h,faction=f,theme=t,bal=500,**k); g.evaluate("__ev('S.st.aliveTotal=8100;save();draw()')"); g.click('.ph .pdots'); g.wait_for_timeout(400); g.screenshot(path=f'/tmp/kpk-tests/c{i}.png'); print(w,f,g.evaluate(V))
        if i==0:
            g.click('#cardQr'); print(' QR',g.inner_text('#mrkH')); g.click('#mrkOk'); g.click('#cardEd'); print(' редагування',g.evaluate(IDV)); g.click('#v-profedit .backbar button'); print(' назад у',g.evaluate(IDV))
            for d in ('journal','ach','notes','rate'): g.click(f'#cardSt [data-go={d}]'); print(' ',d,g.evaluate(IDV)); g.click('#bnav [data-v=state]'); g.click('.ph .pdots')
            g.click('#v-card .pdots'); print(' крапки',g.evaluate(IDV)); g.click('#bnav [data-v=more]'); g.click('.mrow[data-go=profedit]'); g.click('#v-profedit .backbar button'); print(' з «Ще» назад у',g.evaluate(IDV))
    print('errors',errs)
''')
