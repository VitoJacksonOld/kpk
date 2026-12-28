from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    J='JSON.stringify([+S.hp.toFixed(1),+S.rad.toFixed(1),S.dead,S.suit&&+S.suit.dur.toFixed(1),S.place])'
    def case(nm,place,gap,then,hp=100,rad=0,suit=None,emi=False,sens=True):
        g=new('Кіт',hp=hp,rad=rad,suit=suit); 
        r=ev(g,f"simQuiet=true;S.place='{place}';sensWant={'true' if sens else 'false'};S.sensAuto={'true' if sens else 'false'};sensSeen=Date.now()-{gap}*1000;S.t=gtime()-{gap};"+("S.emiStart=S.t-200;S.emiOn=600;" if emi else "")+then+";simQuiet=false;"+J); print(nm,r); return g
    case('90 с, рад. слабка, прокинувся','radWeak',60,'gameTick()',suit={'k':'STALK','dur':100})
    case('3 хв, та сама зона (слабка аном.)','anomWeak',180,"sensMsg('A|1|1|-80')",suit={'k':'MIL','dur':100})
    case('10 хв, радіація, але вже вийшов','radWeak',600,"sensMsg('-')")
    case('10 хв, радіація, чекає датчик','radWeak',600,"gameTick()")
    case('3 хв, та сама пляма, але рівень інший','radWeak',180,"sensMsg('R|2|1|-60')")
    for q in (200,60):   # КПК закрили в плямі й відкрили наново
        g=new('Кіт'); ev(g,f"simQuiet=true;S.place='radWeak';S.sensAuto=true;S.t=gtime()-{q};window.__s=JSON.stringify(S);0"); g.add_init_script("localStorage.setItem('kpk-mars-demo',"+json.dumps(g.evaluate('window.__s'))+")"); g.reload(); g.wait_for_timeout(1300); ev(g,"sensMsg('-');0"); print('закрили в плямі на',q,'с → радіація близько 30:',28<=ev(g,'S.rad')<=31)
    case('10 хв, датчика немає','radWeak',600,"gameTick()",sens=False)
    case('10 хв чисто, доза 45 %','clear',600,"gameTick()",rad=45)
    case('3 хв своя база','base:Вільні',180,"sensMsg('B|1|1|-60')",hp=40)
    case('викид, 2 хв сну, чисто','clear',240,"gameTick()",emi=True)
    case('8 год не рахується','clear',28800,"gameTick()",rad=50)
    g=case('смерть у сні','radStrong',300,"sensMsg('R|3|1|-40')"); print('  час на реанімацію',ev(g,'canReanim()'),ev(g,'S.why'),ev(g,'S.t-S.deadAt'))
    # троттлінг: таймер мовчить, датчик пише раз на 2 с — імітація зсувом S.t
    g=new('Лис'); print('фон із датчиком, 60 с:',ev(g,"simQuiet=true;S.place='radWeak';for(let i=0;i<30;i++){S.t=gtime()-2;sensMsg('R|1|1|-80')};simQuiet=false;"+J))
    # справжнє прокидання: чекає, тоді датчик мовчить 15 с → 60 с у зоні
    # нечутний звук
    g=new('Звук'); ev(g,"sensWant=true;0"); g.mouse.click(200,300); g.wait_for_timeout(500); print('звук грає',ev(g,'!!kaEl&&!kaEl.paused')); ev(g,"sensWant=false;kaSync();0"); print('після відключення',ev(g,'kaEl.paused'))
    # мертвий
    o=new('Орг',org=True); ev(o,"cmdMake({t:'H',i:'*',w:'rev',n:'z1'}).then(x=>window.__r=x);0")
    d=new('Дух'); ev(d,"S.hp=0;die('Убитий у бою');draw();0"); L=new('Л',faction='Воля',leader='Воля')
    for nm,c in (('запис',ev(L,"mk('NOTE','N01')")),('рахунок',ev(L,"mk('BILL','ABCDE.100.1.Кіт.')")),('мітки',ev(L,"mk('MRK','a')")),('наказ',ev(L,"mk('ORD','a')")),('ID',ev(L,"idCode()")),('звичайна','MARS|MED50|1|'+'a'*70)):
        ev(d,"$('deadRes').textContent='';0"); d.evaluate("c=>{window.__c=c;__ev('scanIn(window.__c)')}",c); d.wait_for_timeout(200); print(' мертвий +',nm,':',d.inner_text('#deadRes'),'| вікно',d.is_visible('#resBox'),d.is_visible('#payAsk'))
    d.evaluate("__ev('scanIn(`MARS|SCI|1|"+"a"*70+"`)')"); d.wait_for_timeout(200); print(' жовта без підпису →',d.inner_text('#deadRes')); print(' реанімація:',d.inner_text('#reanim').replace(chr(10),' ')); print(ev(d,"useCode(mk('MED75','q1')).ok+' '+S.hp"))
    ev(o,"cmdMake({t:'H',i:'"+ev(d,'MY_ID')+"',w:'rev',n:'z2'}).then(x=>window.__r=x);0"); o.wait_for_timeout(400); ev(d,"S.hp=0;die('Загинув під викидом');draw();0"); d.evaluate("c=>{window.__c=c;__ev('scanIn(window.__c)')}",o.evaluate("window.__r")); d.wait_for_timeout(400); print(' команда організатора:',ev(d,J))
    print(' живому: синя',ev(d,"S.hp=20;useCode(mk('MED75','q2'));S.hp"),'жовта',ev(d,"S.hp=20;S.rad=60;useCode(mk('SCI','q3'));S.hp+'/'+S.rad"),'горілка ×3, хв',ev(d,"useCode(mk('VODKA','1'));useCode(mk('VODKA','2'));useCode(mk('VODKA','3'));Math.round((S.vodkaUntil-S.t)/60)"),'сила за хв',ev(d,"S.rad=40;S.place='clear';for(let i=0;i<60;i++)step();+(40-S.rad).toFixed(1)"))
    print('errors',errs)
''')
