"""Підняття вбитого аптечками (синя 15 %, жовта 30 %) і кнопка датчика на екрані реєстрації."""
from start import PRE as pre
exec(pre+r'''
    ev=lambda g,c: g.evaluate("c=>__ev(c)",c)
    o=new('Орг',org=True); cs={k:o.evaluate("k=>__ev(`prnSign('${k}','T1-PERM')`)",k) for k in ('MED50','MED75','SCI')}
    for place in ('clear','base:Вільні'):
        for k in cs:
            for gap in (0,60,80):
                g=new('Кіт',rad=30 if k=='SCI' else 0); ev(g,f"S.place='{place}';S.hp=0;die('Убитий у бою');S.t-={gap};S.deadAt-={gap};0")
                g.evaluate("c=>__ev('scanIn')(c)",cs[k]); g.wait_for_timeout(1300); print(place,k,'пропущено',gap,'с → мертвий' if ev(g,'S.dead') else 'с → здоровʼя %d %%'%round(ev(g,'S.hp')))
                g.context.close()
    n=new('',prof={'cs':'','reg':False,'locked':False})
    n.evaluate("""()=>{window.__n=0;const ch={addEventListener:(e,f)=>{window.__f=f},startNotifications:async()=>{},readValue:async()=>new TextEncoder().encode('-'),writeValue:async()=>{}};
      const d={name:'MARS-7',addEventListener(){},gatt:{connected:true,connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async()=>ch})}),disconnect(){}}};
      Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>{window.__n++;return d}}})}""")
    print('екран',ev(n,'cur'),'|',n.inner_text('#regSensBtn')); n.click('#regSensBtn'); n.wait_for_timeout(500)
    print('вікно вибору датчика відкрито',n.evaluate('window.__n'),'раз |',n.inner_text('#regSensSt'),'|',n.inner_text('#regSensBtn')); n.click('#regSensBtn'); n.wait_for_timeout(300)
    print('після відключення |',n.inner_text('#regSensSt'),'|',n.inner_text('#regSensBtn'),'| екран',ev(n,'cur')); print('errors',errs)
''')
