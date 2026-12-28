import pathlib; src=pathlib.Path(__file__).with_name('damage.py').read_text(); a=src.index("    case('90 с"); b=src.index("    print('errors',errs)")
body="""
    E="S.emiStart=S.t-200;S.emiOn=600;"
    def sleep(nm,place,gap,then,extra=E,sens=True):
        g=new('Кіт'); r=ev(g,f"simQuiet=true;S.place='{place}';sensWant={'true' if sens else 'false'};S.sensAuto=sensWant;sensSeen=Date.now()-{gap}*1000;S.t=gtime()-{gap};{extra}{then};simQuiet=false;JSON.stringify([+S.hp.toFixed(0),+S.rad.toFixed(0),S.dead,S.why,S.place])"); print(nm,r)
    sleep('просто неба, датчик каже чисто','clear',400,"sensMsg('-')")
    sleep('просто неба, без датчика','clear',400,"gameTick()",sens=False)
    sleep('чекає датчик','clear',400,"gameTick()")
    sleep('прокинувся в укритті','clear',400,"sensMsg('S|1|1|-60')")
    sleep('заснув в укритті, вийшов','shelter',400,"sensMsg('-')")
    sleep('відмітився в укритті до сну','clear',400,"sensMsg('-')",extra=E+"S.emiSafe=S.emiStart;")
    sleep('анабіотик','clear',400,"sensMsg('-')",extra=E+"S.anabio=S.emiStart;")
    sleep('викид за розкладом почався й скінчився уві сні','clear',3600,"sensMsg('-')",extra="{const d=new Date(Date.now()-1800e3);S.cfg={v:1,emis:[{c:d.getHours()*60+d.getMinutes(),on:600}]};S.emiDone={}};")
    sleep('викид буде лише згодом','clear',400,"gameTick()",extra="{const d=new Date(Date.now()+1800e3);S.cfg={v:1,emis:[{c:d.getHours()*60+d.getMinutes(),on:600}]};S.emiDone={}};")
    g=new('К',suit={'k':'MIL','dur':100}); print('костюм після двох смертей:',ev(g,"S.hp=0;die('Убитий у бою');S.dead=false;S.hp=0;die('Убитий у бою');S.suit.dur"))
"""
exec(src[:a]+body+src[b:])
