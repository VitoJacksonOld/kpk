# Торговець платить гравцю зі свого екрана; короткий код замість QR в обидва боки; переказ зараховується один раз
from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    fp=lambda t: _re.sub(r'^[A-Z2-9]{5}(?=-)','<ID>',t)
    def typ(g,open_,code): g.click(open_); g.wait_for_timeout(300); g.click('#camM' if g.is_visible('#camM') else '#resCd'); g.fill('#manual',code); g.click('#go'); g.wait_for_timeout(400)
    tr=new('Сидорович',trader=True,trAt='T1',bal=5000); pl=new('Кіт',bal=100,faction='Воля'); x=new('Лис',bal=100)
    go(tr,'trade'); print('кнопки торговця:',[tr.inner_text(s) for s in ('#trScan','#tPay','#tBill')])
    go(pl,'money'); pl.click('#mGet'); idc=pl.inner_text('#blCode'); print('код без суми = ID:',idc==ev(pl,'MY_ID')); pl.fill('#blIn','300'); pl.click('#blSet'); pl.wait_for_timeout(200); code=pl.inner_text('#blCode'); print('код рахунку:',len(code),_re.sub(r'-[0-9A-Z]{3}$','-xxx',fp(code)))
    typ(tr,'#tPay',code[:-1]+('2' if code[-1]!='2' else '3')); print('помилка набору:',tr.inner_text('#codeErr')); tr.click('#codeNo')
    typ(tr,'#tPay',code.lower().replace('-',' ')); print('рахунок:',tr.inner_text('#paT'),tr.inner_text('#paFix')); tr.click('#payMk'); tr.wait_for_timeout(300)
    conf=tr.inner_text('#pdCode'); full=ev(tr,'S.outs[0].code'); print('підтвердження:',_re.sub(r'-[0-9A-Z]{4}$','-xxxx',fp(conf))); tr.click('#pdOk'); print('повернувся до:',ev(tr,'cur'),'| каса',ev(tr,'S.bal'))
    print('чужий гравець:',ev(x,"JSON.stringify(shortOpen("+json.dumps(conf)+"))"))
    typ(pl,'#blScan',conf); print('гравець:',ev(pl,'S.bal'),pl.inner_text('#blT')); print('той самий QR удруге:',ev(pl,"useCode("+json.dumps(full)+").e"),ev(pl,'S.bal'))
    pl.wait_for_timeout(2000); pl.click('#blNo'); typ(tr,'#tPay',idc); print('за ID:',tr.inner_text('#paT'),tr.is_visible('#payAmt')); tr.fill('#payAmt','50'); tr.click('#payMk'); tr.wait_for_timeout(200); c2=tr.inner_text('#pdCode'); f2=ev(tr,'S.outs[0].code'); tr.click('#pdOk')
    print('спершу QR:',ev(pl,"!!useCode("+json.dumps(f2)+").ok"),'| потім код:',ev(pl,"useCode(shortOpen("+json.dumps(c2)+")).e"),ev(pl,'S.bal'))
    print('торговець сканує рахунок загальною кнопкою:',ev(tr,"trCard(mk('BILL','ABCDE.70.9.Лис.за дрова')),$('payAsk').hidden+' '+$('paFix').textContent")); tr.click('#paNo')
    go(x,'money'); x.click('#v-money details.more summary'); x.fill('#mId','ab'); x.click('#mIdGo'); print('рахунок, погане:',x.inner_text('#mIdErr')); x.fill('#mId',idc); x.click('#mIdGo'); x.wait_for_timeout(200); print('рахунок, ID:',x.is_visible('#payAsk'))
    for w,h in ((360,640),(740,360)):
        q=new('Сидорович',w,h,trader=True,trAt='T1',bal=5000); go(q,'trade'); q.wait_for_timeout(200); q.screenshot(path=f'/tmp/kpk-tests/pc_{w}.png'); ev(q,"billOpen(12500,'Аптечка');0"); q.wait_for_timeout(300); q.screenshot(path=f'/tmp/kpk-tests/pb_{w}.png'); print(w,'кнопки видно:',ev(q,"[$('blNo'),$('blScan')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)"))
    print('errors',errs)
''')
