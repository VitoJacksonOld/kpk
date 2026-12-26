from start import PRE as pre
exec(pre+'''
    tr=new('Сидорович',trader=True)
    for k,r in (('JACK',26),('STALK',48),('SCI',98),('MIL',96),('EXO',130)):
        for d,disc in ((99,0),(55,0),(0,0),(50,5),(50,15)):
            c=tr.evaluate(f"__ev('repairCost(`{k}`,{d},{disc})')"); w=-(-r*(100-d)*(100-disc)//100); assert c==w,(k,d,disc,c,w)
        print(k,tr.evaluate(f"__ev('repairCost(`{k}`,99)+` за 1 %, з нуля `+repairCost(`{k}`,0)')"))
    pl=new('Кіт',bal=5000,suit={'k':'MIL','dur':55}); pl.click('#homeRep'); c=pl.evaluate("window.__last"); pl.click('#mrkOk')
    tr.evaluate("c=>{window.__c=c;__ev('traderScan(window.__c)')}",c); tr.wait_for_timeout(300); print(tr.inner_text('#handCard').replace(chr(10),' | ')); tr.click('#handCard button >> nth=0'); tr.wait_for_timeout(300); q=tr.evaluate("window.__last"); print(q); scan(pl,q); print('гроші',st(pl)['bal'],'міцність',st(pl)['suit']['dur']); print('errors',errs)
''')
