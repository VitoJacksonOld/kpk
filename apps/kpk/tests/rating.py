# Рейтинг: запис, показ, зависання зв'язку, відмова таблиці, симулятор
from start import PRE as pre
exec(pre+'''
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    def go(nm,post,get,extra='',wait=700):
        g=new('Кіт');
        g.evaluate("""([po,ge])=>{window.__p=0;window.__u='';window.fetch=async(u,o)=>{const f=o&&o.method==='POST'?(window.__p++,po):(window.__u=String(u),ge);if(f==='hang')return new Promise((_,n)=>o.signal.addEventListener('abort',()=>n(o.signal.reason)));if(f==='err')throw new TypeError('x');return new Response(JSON.stringify(f))};const T=AbortSignal.timeout.bind(AbortSignal);AbortSignal.timeout=()=>T(400)}""",[post,get])
        ev(g,"lbBusy=false;S.lb=null;"+extra+"tab('rate');document.getElementById('rateNow').click();0"); g.wait_for_timeout(wait)
        a=ev(g,"JSON.stringify([rateNote.textContent,document.querySelectorAll('#rateList .rk').length,window.__p,/&id=/.test(window.__u),lbBusy])"); print(nm,'|',a); return g
    OK={'ok':True,'added':1,'dup':0,'bad':0}; TOP={'ok':True,'list':[{'id':'A','cs':'<b>Лис</b>','fac':'Воля','pts':5}],'total':1,'me':None}
    go('усе гаразд',OK,TOP)
    go('ключ не збігається',{'ok':True,'added':0,'dup':0,'bad':1},TOP)
    go('таблиця зайнята',{'ok':False,'error':'Таблиця зайнята, спробуйте ще раз'},TOP)
    g=go('зв’язок завис','hang','hang',wait=1500)
    g.evaluate("t=>{window.fetch=async(u,o)=>new Response(JSON.stringify(o&&o.method?{ok:true}:t))}",TOP); ev(g,"document.getElementById('rateNow').click();0"); g.wait_for_timeout(500); print('  і кнопка знову працює:',ev(g,"document.querySelectorAll('#rateList .rk').length")==1)
    go('скрипт із помилкою',OK,{'ok':False,'error':'Немає аркуша'})
    go('симулятор: показ без запису',OK,TOP,"S.sim=true;")
    print('errors',errs)
''')
