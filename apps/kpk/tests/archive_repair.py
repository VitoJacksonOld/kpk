from start import PRE as pre
exec(pre+'''
    N={k:{'at':'10:0%d'%i,'read':i>0} for i,k in enumerate(['N04','N02','N03','N01'])}; N['ORD-1']={'at':'10:30','read':False,'n':5}; O={'ORD-1':{'t':'Зайняти точку до 15:00 і тримати','by':'Командир','at':'10:30','x':500,'y':700}}
    SU={'k':'MIL','dur':45}; V="(()=>{const v=document.querySelector('.view.on');return [v.scrollHeight-v.clientHeight,v.scrollWidth-v.clientWidth]})()"
    for i,(w,h,t,f,k) in enumerate([(390,844,'les','Воля',{'notes':N,'orders':O}),(390,844,'std','Вільні',{}),(360,640,'azs','Воля',{'notes':N,'orders':O}),(740,360,'vilni','Вільні',{'notes':N})]):
        g=new('Старий Шуруп',w,h,faction=f,theme=t,suit=SU,bal=500,**k); g.screenshot(path=f'/tmp/kpk-tests/b{i}p.png'); print(w,'профіль',g.evaluate(V)); go(g,'notes'); g.wait_for_timeout(500); g.screenshot(path=f'/tmp/kpk-tests/b{i}.png'); print(' архів',g.evaluate(V),g.inner_text('#nSub'),g.locator('#nCat button').all_inner_texts())
        if i==0:
            print([x.replace(chr(10),' | ') for x in g.locator('.nrow').all_inner_texts()])
            g.click('[data-nid=N01]'); g.wait_for_timeout(300); g.screenshot(path='/tmp/kpk-tests/b4.png'); g.click('#nDet [aria-label="Наступний запис"]'); print(' далі:',g.inner_text('#nDet h2')); g.wait_for_timeout(200); g.screenshot(path='/tmp/kpk-tests/b5.png'); g.click('#nDet .back'); print(' після читання:',g.inner_text('#nSub')); g.click('#nCat [data-n=doc]'); print(' документи',g.locator('.nrow').count()); g.evaluate("document.querySelector('[data-go=journal]').click()"); g.wait_for_timeout(200); g.click('#jItems [data-trk]'); g.wait_for_timeout(400); print(' старий наказ у завданнях, мапа',g.is_visible('#v-map'))
            repair(g); code=g.evaluate("window.__last"); print(code,g.inner_text('#mrkT')); g.screenshot(path='/tmp/kpk-tests/b6.png'); g.click('#mrkOk'); go(g,'state'); g.click('#suitPic'); g.wait_for_timeout(200); g.screenshot(path='/tmp/kpk-tests/b7.png'); print(' кнопка на екрані костюма',g.is_visible('#suitRep'))
            tr=new('Сидорович',trader=True); tr.evaluate("c=>{window.__c=c;__ev('traderScan(window.__c)')}",code); tr.wait_for_timeout(300); print(' торговець:',tr.inner_text('#handCard').replace(chr(10),' | '))
    z=new('Новий',suit={'k':'MIL','dur':100}); print('цілий костюм, кнопка:',(z.click('#suitPic'),z.is_visible('#suitRep'))[1]); z=new('Голий'); print('без костюма:',(z.click('#suitPic'),z.is_visible('#suitRep'))[1])
    print('errors',errs)
''')
