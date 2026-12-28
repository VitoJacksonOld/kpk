# Завдання від лідера: отримання, місце в «Завданнях», відстеження на мапі, виконання, чужа фракція, перехід зі старих наказів
from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    W="FACS.indexOf('Воля')"
    g=new('Кіт'); ev(g,"S.faction='Воля';S.quests={Q1:{step:0,done:false,at:'12:00'}};S.orders={};S.marks=[];S.trk='';save();draw();0")
    ev(g,f"useCode(mk('ORD',`ABCDE~${{{W}}}~Лис~a1~12:00$300@600,700~Зайняти <b>водокачку</b>`));0"); g.wait_for_timeout(300)
    print('відкрито завдання:',ev(g,"cur+' '+jSel"),'| на головному:',ev(g,"hqN.textContent+' / '+hqS.textContent"),'| у списку:',ev(g,"JSON.stringify(taskAct())"),'| в архіві:',ev(g,"Object.keys(S.notes).length"))
    g.click('#jDet [data-trk]'); g.wait_for_timeout(500); print('на мапі:',ev(g,"cur+' '+mSel+' '+!!document.querySelector('#mapSvg [data-m=\\"q:ORD-a1\\"]')"))
    ev(g,f"ldNet=true;useCode(mk('ORD',`ABCDE~${{{W}}}~Лис~a2~12:10~Без місця`));ldNet=false;0"); print('відстежуване не перемкнулося:',ev(g,"trackedQuest()"),'| повтор не дублює:',ev(g,f"(ldNet=true,useCode(mk('ORD',`ABCDE~${{{W}}}~Лис~a2~12:10~Без місця`)),ldNet=false,taskAct().length)"))
    print('чужа фракція:',ev(g,"JSON.stringify(useCode(mk('ORD',`ABCDE~0~Лис~a3~12:10~Чуже`)))"))
    p0=ev(g,"myPts().total"); ev(g,"tab('journal');ordOpen('ORD-a1');0"); g.click('[data-odone]'); print('виконано:',ev(g,"JSON.stringify([taskAct(),S.marks.length])"),'| рейтинг не змінився:',ev(g,"myPts().total")==p0)
    g.click('[data-oback]'); print('повернуто:',ev(g,"JSON.stringify([taskAct(),S.marks.length])")); g.click('[data-odone]'); g.click('[data-odel]'); print('видалено:',ev(g,"JSON.stringify(Object.keys(S.orders))"))
    print('пішов із фракції:',ev(g,"S.faction='Вільні';draw();JSON.stringify(taskAct())"))
    s=json.loads(ev(g,"JSON.stringify(S)")); s.update(faction='Воля',notes={'ORD-old':{'at':'10:00','read':True}},orders={'ORD-old':{'t':'Старий наказ','by':'Лис','at':'10:00'}},trk=''); g.add_init_script("localStorage.setItem('kpk-mars-demo',"+json.dumps(json.dumps(s))+")"); g.reload(); g.wait_for_timeout(700); print('старий наказ:',ev(g,"JSON.stringify([taskAct(),Object.keys(S.notes)])"))
    print('errors',errs)
''')
