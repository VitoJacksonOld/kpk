# Досягнення за QR від організатора; черга записів для таблиці; як часто КПК питає таблицю
from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    MOCK="""()=>{window.__r=[];window.fetch=async(u,o)=>{const b=o&&o.body?JSON.parse(o.body):null;window.__r.push(b?(b.records?'POST '+b.records.map(r=>r.type+(r.d.sum||'')).join(','):'POST '+Object.keys(b)[0]):(String(u).includes('cmd=1')?'cmd':String(u).includes('top=20')?'top':String(u).includes('cfg=1')?'cfg':'?'));return new Response(JSON.stringify(b?{ok:true,added:1,bad:0,accepted:(b.records||[]).map(r=>r.id)}:{ok:true,cmds:[],list:[],cfg:null}))}}"""
    o=new('Орг',org=True); g=new('Кіт'); go(o,'game'); o.click('#v-game details.more summary'); print('у списку:',o.locator('#gAchL .acq').count(),'з',ev(o,'ACH.length'),'|',o.locator('#gAchL .acq').first.inner_text().replace(chr(10),' / '))
    o.click('[data-acq=made]'); o.wait_for_timeout(600); print('вікно:',o.inner_text('#aqT'),'|',o.inner_text('#aqC'),'| за ID:',o.is_visible('#aqSend')); raw=o.evaluate('window.__last')
    scan(g,raw); print('гравець:',ev(g,"[!!S.ach.made,S.tq.filter(r=>r.type==='ach').map(r=>r.d.name).join()].join(' | ')")); g.wait_for_timeout(300)
    use=lambda x,c: ev(x,"cmdMake("+json.dumps(c)+").then(r=>cmdOpen(r)).then(c=>JSON.stringify(useCmd(c)))")
    print('удруге:',ev(g,"cmdOpen("+json.dumps(raw)+").then(c=>useCmd(c).e)")); print('застарілий:',use(o,{'t':'A','x':'vet','e':1})[:60]); print('підробка:',ev(g,"cmdOpen("+json.dumps(raw.replace('|CMD|e','|CMD|f'))+").then(c=>String(c))"))
    o.click('#aqOk'); o.fill('#gPid','ab12'); o.click('[data-acq=vet]'); print('за ID:',o.inner_text('#aqSend')); o.click('#aqOk')
    g.evaluate(MOCK); g.wait_for_timeout(2500); ev(g,"nsBusy=false;S.tq=[];S.tqT=Date.now();0"); g.evaluate("window.__r=[]")
    ev(g,"log('☠ радіація');log('Профіль оновлено');log('Костюм відремонтовано');log('☠ радіація');0"); print('у черзі:',ev(g,"JSON.stringify(S.tq.map(r=>[r.type,r.d.text]))"))
    ev(g,"netSync()"); print('без грошей:',g.evaluate('window.__r')); g.evaluate('window.__r=[]')
    ev(g,"hist(-50,'Кому: Лис');netSync()"); print('з грошима:',g.evaluate('window.__r'),'| лишилось',ev(g,'S.tq.length')); g.evaluate('window.__r=[]')
    ev(g,"S.tqT=Date.now()-1900000;netSync()"); print('за пів години:',g.evaluate('window.__r')); g.evaluate('window.__r=[]')
    ev(g,"lbAt=0;tab('rate');0"); g.evaluate("for(let i=0;i<5;i++)document.getElementById('rateNow').click()"); g.wait_for_timeout(500); g.evaluate("document.getElementById('rateNow').click()"); print('рейтинг, 6 натискань:',g.evaluate('window.__r'),'|',_re.sub(r'[0-9]+ с','N с',g.inner_text('#rateNote'))); g.evaluate('window.__r=[]')
    ev(g,"S.sim=true;hist(9,'x');netSync()"); print('симулятор:',g.evaluate('window.__r'),ev(g,'S.tq.length'))
    print('errors',errs)
''')
