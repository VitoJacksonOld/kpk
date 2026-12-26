import json,re
from start import PRE as pre
Q={}; CFG={}
def server(route):
    from urllib.parse import urlparse,parse_qs
    r=route.request
    if r.method=='POST':
        b=json.loads(r.post_data); res={'ok':True,'accepted':[]}
        if 'cfg' in b: CFG[b['game']]=b['cfg']
        if 'cmdq' in b: assert re.match(r'MARS\|(CMD|PAY)\|',b['cmdq']['raw']) and len(b['cmdq']['raw'])<=900; Q.setdefault(b['cmdq']['pid'],[]).append(b['cmdq']['raw'])
        elif 'ack' in b: Q[b['ack']['pid']]=[x for x in Q.get(b['ack']['pid'],[]) if x not in b['ack']['raws']]
    else:
        q=parse_qs(urlparse(r.url).query); res={'ok':True,'list':[],'total':0,'cmds':Q.get((q.get('id') or [''])[0],[])} if 'top' in q else {'ok':True,'cfg':CFG.get(q['game'][0])}
    route.fulfill(status=200,content_type='application/json',body=json.dumps(res),headers={'Access-Control-Allow-Origin':'*'})
exec(pre+'''
    ok=lambda n,c,d='':print('OK  ' if c else 'FAIL',n,d)
    net=lambda g:g.context.route(re.compile('script.google.com'),server); last=lambda g:g.evaluate("window.__last"); myid=lambda g:(g.click('#homeId'),g.evaluate('window.__last'),g.click('#mrkOk'))[1]
    L=new('Командир',faction='Воля',leader='Воля'); net(L); a=new('Кіт',faction='Воля',hp=70,rad=30,suit={'k':'MIL','dur':40}); net(a); a.screenshot(path='/tmp/kpk-tests/i1.png')
    L.click('#bnav [data-v=more]'); L.click('#navLead'); cam(L,'#leadScan',myid(a)); L.click('#ldOrd'); L.fill('#ordTx','Зайняти точку до 15:00 і тримати'); L.screenshot(path='/tmp/kpk-tests/i2.png'); L.click('#ordPos'); L.wait_for_timeout(600); print(L.inner_text('#mapNote'),'кнопка вимкнена',L.is_disabled('#pickOk')); L.mouse.click(220,330); L.wait_for_timeout(200); sq=L.inner_text('#mapNote'); print(sq); L.screenshot(path='/tmp/kpk-tests/i3.png'); L.click('#pickOk'); L.wait_for_timeout(200); ok('текст зберігся, місце є',L.input_value('#ordTx').startswith('Зайняти') and sq.split()[-1] in L.inner_text('#ordPosT'),L.inner_text('#ordPosT')); L.screenshot(path='/tmp/kpk-tests/i4.png')
    L.click('#ordGo'); L.wait_for_timeout(700); o=last(L); print(o,L.inner_text('#mrkT')); L.click('#mrkOk'); ok('мітка в лідера',len([m for m in st(L)['marks'] if m.get('ord')])==1)
    scan(a,o); a.wait_for_timeout(300); print(a.inner_text('#nDet').replace(chr(10),' / ')); a.screenshot(path='/tmp/kpk-tests/i5.png'); a.click('[data-omap]'); a.wait_for_timeout(600); print(a.inner_text('#msheet').replace(chr(10),' / ')); a.screenshot(path='/tmp/kpk-tests/i6.png'); ok('мітка в бійця',len(st(a)['marks'])==1); ok('не йде назад лідеру',not a.is_visible('#mkSend')); scan(a,o); ok('не дублюється',len(st(a)['marks'])==1)
    L.click('#ldOrd'); L.fill('#ordTx','Без місця'); L.click('#ordPos'); L.wait_for_timeout(300); L.click('#pickNo'); L.wait_for_timeout(200); L.click('#ordGo'); L.wait_for_timeout(500); print(last(L)); L.click('#mrkOk'); L.click('#bnav [data-v=map]'); L.wait_for_timeout(300); ok('після наказу мапа звичайна',L.is_visible('#mkBar') and not L.is_visible('#pickBar'))
    g=new('К',740,360,faction='Воля',leader='Воля'); g.click('#bnav [data-v=more]'); g.click('#navLead'); g.click('#ldOrd'); g.screenshot(path='/tmp/kpk-tests/i7.png')
    o=new('Орг',org=True); o.click('#navGame'); o.click('#gSim'); o.click('#simGo'); o.click('#simTest'); o.wait_for_selector('.srow'); print(o.inner_text('#simRep .card'),o.locator('.srow.bad').all_inner_texts()); print('errors',errs)
''')
