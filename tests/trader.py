from start import PRE as pre
exec(pre+'''
    o=new('Орг',org=True); o.click('#navGame'); got=[]
    o.evaluate("navigator.clipboard.writeText=async t=>{window.__cp=t}")
    for n in (3,):
        o.click(f'#gRoles .emr:has-text("Торговець") [data-rcopy]'); o.wait_for_timeout(200); c=o.evaluate("window.__cp"); t=new('Сидорович'); scan(t,c); got.append((t.inner_text('#trName'),t.is_visible('#v-trade'),st(t).get('trader'))); tr=t if n==3 else None
        if n==3: keep=t
    print(got); tr=keep; pl=new('Кіт',bal=9000,suit={'k':'JACK','dur':40},quests={'Q2':{'step':3,'done':False}},faction='Воля')
    tr.wait_for_timeout(300)
    for g in (0,0,3): tr.click(f'[data-g="{g}"]')
    tr.click('[data-gm="0"]'); tr.click('[data-g="4"]'); tr.wait_for_timeout(150); print(tr.inner_text('#tItems'),tr.inner_text('#tTot')); tr.screenshot(path='/tmp/kpk-tests/w1.png')
    tr.click('[data-go2]'); tr.click('#tQ [data-q="50"]'); tr.click('#tAdd'); tr.wait_for_timeout(100); print(tr.inner_text('#tBill'))
    tr.click('#tBill'); tr.wait_for_timeout(200); bill=tr.evaluate("window.__last"); print(bill); scan(pl,bill); pl.click('#payMk'); pl.wait_for_timeout(300); pay=pl.evaluate("window.__last"); pl.click('#pdOk')
    cam(tr,'#blScan',pay); print(tr.inner_text('#blWhat')); tr.wait_for_timeout(1800); tr.screenshot(path='/tmp/kpk-tests/w2.png'); tr.click('#blNo'); tr.wait_for_timeout(1100)
    tr.click('[data-tt=cash]'); tr.wait_for_timeout(200); tr.screenshot(path='/tmp/kpk-tests/w3.png'); print(tr.inner_text('#tSales').replace(chr(10),' / '))
    tr.click('[data-tt=price]'); tr.wait_for_timeout(200); tr.screenshot(path='/tmp/kpk-tests/w4.png'); tr.click('[data-tt=sell]')
    # ремонт
    pl.evaluate("document.querySelector('[data-hist=suit],[data-go=suit]')&&0"); sq=pl.evaluate("""()=>{const h=s=>{let x=2166136261;for(const c of s){x^=c.charCodeAt(0);x=Math.imul(x,16777619)>>>0}return x.toString(36).toUpperCase().slice(0,5)};const i=localStorage.getItem('kpk-mars-id').replace(/"/g,'')+'.JACK.40.0.Кіт';return 'MARS|REPR|'+i+'|'+h('REPR'+i)}""")
    cam(tr,'#trScan',sq); print('ремонт:',tr.inner_text('#handCard')[:90].replace(chr(10),' / ')); 
    if tr.is_visible('#rpCard'): tr.click('#rpCard'); tr.wait_for_timeout(300); tr.screenshot(path='/tmp/kpk-tests/w5.png')
    tr.click('#tsNo'); print('закрито',not tr.is_visible('#tScan'))
    cam(tr,'#trScan','бла'); print('чуже:',tr.inner_text('#handCard')); tr.click('#tsNo')
    for w,h in [(360,640),(740,360)]:
        q=new('Сидорович',w,h,trader=True,trAt='T4',price={'T4':[{'k':'MED50','n':'Моя','p':777},{'n':'Б','p':5}]},bal=500); q.click('#navTrade'); q.click('[data-g="1"]'); q.wait_for_timeout(200); q.screenshot(path=f'/tmp/kpk-tests/w_{w}.png'); print(q.inner_text('#goods')[:30].replace(chr(10),' '),w,'гор. переповнення',q.evaluate("(()=>{const v=document.getElementById('v-trade');return v.scrollWidth-v.clientWidth})()"))
    print('рядків торговця:',o.locator('#gRoles .emr:has-text("Торговець")').count())
    for qid in ('Q1','Q2','Q3'):
        c=tr.evaluate("q=>{const h=s=>{let x=2166136261;for(const c of s){x^=c.charCodeAt(0);x=Math.imul(x,16777619)>>>0}return x.toString(36).toUpperCase().slice(0,5)};const i='ABCDE.'+q+'.Кіт';return 'MARS|HAND|'+i+'|'+h('HAND'+i)}",qid); cam(tr,'#trScan',c); print(qid,tr.inner_text('#handCard')[:110].replace(chr(10),' / ')); tr.click('#tsNo')
    o.click('#gSim'); o.click('#simGo'); o.click('#simTest'); o.wait_for_selector('.srow'); print(o.inner_text('#simRep .card'),o.locator('.srow.bad').all_inner_texts()); print('errors',errs)
''')
