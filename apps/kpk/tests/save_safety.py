# Гроші й персонаж не губляться: нема місця, дві вкладки, багато переказів без інтернету, пошкоджене збереження
from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    pay=lambda g,to,a: ev(g,"(()=>{payOpen({to:'"+to+"',name:'',amt:"+str(a)+",bill:0,what:''});$('payMk').onclick();return S.bal+' | квитанція '+!$('payDone').hidden+($('payErr').textContent&&' | '+$('payErr').textContent)})()")
    FULL="()=>{window.__si=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('q','QuotaExceededError')}}"
    a=new('Кіт',bal=500); a.evaluate(FULL); print('1 нема місця:',pay(a,'ABCDE',100),'| переказів',ev(a,'(S.outs||[]).length'),'| попередження видно',a.is_visible('#saveWarn'))
    ev(a,"tab('money');0"); a.evaluate("()=>{Storage.prototype.setItem=window.__si}"); ev(a,"$('payAsk').hidden=false;0"); a.click('#payMk'); print('  місце з’явилось:',ev(a,'S.bal'),st(a)['bal'],'| попередження',a.is_visible('#saveWarn'))
    def second(pg):
        q=pg.context.new_page(); q.on('pageerror',lambda e:errs.append('друга: '+e.message)); q.add_init_script(SPY); q.route(_re.compile(r'/app[.]js'),lambda r:r.fulfill(content_type='text/javascript; charset=utf-8',body=JS)); q.goto(U); q.wait_for_timeout(3500); return q
    b1=new('Лис',bal=500); c=second(b1); print('2 друга вкладка:',c.inner_text('#bootBox').replace(chr(10),' / ')); print('  перша платить:',pay(b1,'ABCDE',100))
    c.click('#bootBox button'); c.wait_for_timeout(2500); b1.wait_for_timeout(500); print('  забрала керування:',ev(c,'S.bal+" "+S.outs.length'),'| перша:',b1.inner_text('#bootBox h2')); print('  друга платить:',pay(c,'FGHJK',100),'|',st(c)['bal'],[o['n'] for o in st(c)['outs']])
    c.close(); b1.wait_for_timeout(300); b1.click('#bootBox button'); b1.wait_for_timeout(2500); print('  назад:',ev(b1,'S.bal+" "+S.outs.length')); b1.reload(); b1.wait_for_timeout(2500); print('  звичайний перезапуск:',b1.is_hidden('#bootBox'),ev(b1,'winOwn'))
    d=second(b1); ev(b1,"winChan.onmessage=null;0"); d.click('#bootBox button'); d.wait_for_timeout(5500); print('  перша спить, замок забрано:',ev(d,'S.bal'),'|',b1.inner_text('#bootBox h2'))
    e=new('Жук',bal=500); ev(e,"(()=>{for(let i=0;i<30;i++)payMake({to:'ABCDE',amt:1,bill:0,name:'',what:''},1);save()})()"); go(e,'money'); e.wait_for_timeout(200); print('3 30 переказів без мережі:',ev(e,'S.bal'),ev(e,'S.outs.length'),'| у списку',e.locator('#mOut [data-ot]').count(),e.inner_text('#mOut .grp'))
    ev(e,"(()=>{S.outs.forEach(o=>o.sent=1);payMake({to:'ABCDE',amt:1,bill:0,name:'',what:''},1)})()"); print('  доставлені не накопичуються:',ev(e,'S.outs.length'))
    ev(e,"window.__n=0;window.fetch=async(u,o)=>{window.__n++;const x=JSON.parse(o.body).cmdq;return new Response(JSON.stringify(x.pid=='FULLL'?{ok:false,error:'Черга гравця повна'}:{ok:true}))};S.outs=[];payMake({to:'FULLL',amt:1,bill:0,name:'',what:''},1);payMake({to:'ABCDE',amt:1,bill:0,name:'',what:''},1);S.outs.reverse();outsFlush()"); e.wait_for_timeout(600); print('  повна черга одного не тримає решту:',ev(e,"S.outs.map(o=>o.to+o.sent).join()"))
    ev(e,"S.leader='Воля';ksGet().bal=100;S.outs=[];save();0"); e.evaluate(FULL); ev(e,"ksM={m:'out',o:null,who:{id:'ABCDE',cs:'Кіт'}};$('kwA').value=40;$('kwGo').onclick();0"); print('  каса, нема місця:',ev(e,'ksGet().bal+" "+S.outs.length'),'|',e.inner_text('#resBox')[:60].replace(chr(10),' '))
    f=new('Сокіл',bal=777,payN=5); print('4 копія є:',f.evaluate("!!localStorage.getItem('kpk-mars-bak')")); f.evaluate("()=>{const s=localStorage.getItem('kpk-mars-demo').slice(0,200);window.__bad=s;Storage.prototype.setItem.call(localStorage,'kpk-mars-demo',s);Storage.prototype.setItem=function(){}}"); f.reload(); f.wait_for_timeout(2500)
    print('  екран:',_re.sub(r'за [0-9. :]+','за <дата>',f.inner_text('#bootBox').replace(chr(10),' / '))); print('  не затерто:',f.evaluate("localStorage.getItem('kpk-mars-demo').length"),f.evaluate("localStorage.getItem('kpk-mars-bad').length")); f.screenshot(path='/tmp/kpk-tests/bad.png')
    f.click('#bootBox button:has-text("Відновити")'); f.wait_for_timeout(2500); print('  відновлено:',ev(f,'S.prof.cs+" "+S.bal+" №"+S.payN'))
    f.evaluate("()=>{localStorage.removeItem('kpk-mars-bak');localStorage.setItem('kpk-mars-demo','{');Storage.prototype.setItem=function(){}}"); f.reload(); f.wait_for_timeout(1000); print('  без копії:',f.locator('#bootBox button').all_inner_texts()); r=f.locator('#bootBox button').last; r.click(); print('  питає ще раз:',r.inner_text()); r.click(); f.wait_for_timeout(2000); print('  новий персонаж:',ev(f,'S.prof.reg+" "+S.bal'))
    g=new('Ворон',bal=300,log={'a':1},ntf=[1,{'t':'x'}],notes=None,ppl='x',hp='9'); print('5 зіпсовані дрібниці:',ev(g,'[S.prof.cs,S.bal,S.hp,S.log.length,Array.isArray(S.ntf),JSON.stringify(S.notes)].join(" ")'),'| оригінал лишився',g.evaluate("!!localStorage.getItem('kpk-mars-bad')"))
    print('errors',errs)
''')
