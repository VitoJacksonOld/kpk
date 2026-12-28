# Пам'ять датчика: той самий маршрут рахується двічі — «телефон не спав» і «телефон спав, запис забрали з датчика».
# Датчик справжній: firmware/mars_sensor/zlog.h збирається g++ і відповідає КПК замість Bluetooth. Потрібен g++.
import subprocess,tempfile,os
from start import PRE as pre, ROOT
D=tempfile.mkdtemp()
open(D+'/s.cpp','w').write('''#include "%s/firmware/mars_sensor/zlog.h"
#include <stdlib.h>
int main(int c,char**v){ volatile int th[6]; for(int i=0;i<6;i++) th[i]=atoi(v[1+i]); int bs=atoi(v[7]); uint32_t ask=atoi(v[8]),t=1000;
 for(int i=9;i+3<c;i+=4){ char T=v[i][0]; int l=atoi(v[i+1]),r=atoi(v[i+2]); uint32_t e=t+atoi(v[i+3])*1000;
  if(T=='P'){ for(uint32_t q=t;q<t+2000;q+=170) zlHit(l,q); }
  for(;t<e;t+=170) zlPut(T!='-'&&T!='P',T=='-'||T=='P'?0:zlZone(T,l,r,th,bs),t); t=e; }
 zlPut(false,0,t); char o[220]; for(int k=0;;k++){ zlAsk(ask,k,o,sizeof o); puts(o); if(k==1){ zlAsk(ask,k,o,sizeof o); puts(o);} if(!strstr(o,"|1|")) break; } }
'''%ROOT)
subprocess.check_call(['g++','-O1','-Wall','-Werror','-Wno-unused-function','-Wno-misleading-indentation','-o',D+'/s',D+'/s.cpp'])
exec(pre+'''
    import subprocess
    ev=lambda g,c: g.evaluate("c=>{window.__c=c;return __ev(window.__c)}",c)
    J='JSON.stringify([+S.hp.toFixed(0),+S.rad.toFixed(0),S.dead,S.why||""])'
    def chunks(g,way,ask):
        th=ev(g,"JSON.stringify((T=>[T.aW,T.aM,T.aN,T.rW,T.rM,T.rS,T.bs].map(v=>Math.round(v+S.sensOff)))(TH()))"); a=[str(x) for x in json.loads(th)]
        o=subprocess.check_output([D+'/s',*a,str(ask),*[str(x) for w in way for x in w]],text=True).split(chr(10))[:-1]
        if len(o)>2 and o[1]!=o[2]: print('  !! повторний запит дає інше',o[1],o[2])
        return [o[0]]+o[2:] if len(o)>2 else o
    def pl(g,w): return ev(g,f"sensPlace('{w[0]}|{w[1]}|1|{w[2]}'.split('|'))") if w[0] not in '-P' else 'clear'
    def case(nm,way,start='clear',extra='',lost=0,parts=False):
        n=sum(w[3] for w in way); base=f"simQuiet=true;S.dead=false;S.hp=100;S.rad=0;S.sensHist=true;S.sensAuto=true;sensWant=true;autoGame();S.emiStart=0;S.emiSafe=0;S.cfg=null;gapW=null;"
        a=new('Кіт',suit=None); ev(a,base+f"S.t=gtime()-{n};"+extra+"0")
        for w in way: ev(a,f"if({'true' if w[0]=='P' else 'false'}&&!S.dead)psiHit();gapSteps({w[3]},S.dead?'clear':'{pl(a,w)}');0")
        g=new('Лис',suit=None); c=chunks(g,way,n) if not lost else chunks(g,way[lost:],n)
        ev(g,base+f"S.place='{start}';S.t=gtime()-{n};"+extra+"window.__q='';window.__ch="+json.dumps(c)+";sensCfgCh={writeValue:async v=>{const t=new TextDecoder().decode(v);if(t[0]==='H')window.__q=t}};histCh={readValue:async()=>new TextEncoder().encode(window.__ch[+window.__q.split('|')[2]])};sensMsg('-');0")
        g.wait_for_timeout(700); r1=json.loads(ev(a,J)); r2=json.loads(ev(g,J)); near=abs(r1[0]-r2[0])<=4 and abs(r1[1]-r2[1])<=4 and r1[2:]==r2[2:]
        print(nm,'| не спав',r1,'| спав',r2 if not near else 'те саме','| частин',len(c) if not parts else len(c)>2,'| лишилось с',ev(g,'gtime()-S.t')<=1)
    case('зайшов у пляму й вийшов',[('-',0,0,60),('R',1,-85,40),('-',0,0,100)])
    case('дві аномалії й пляма',[('-',0,0,30),('A',1,-85,30),('-',0,0,60),('A',1,-70,20),('R',1,-75,25),('-',0,0,60)])
    case('аномалія впритул',[('-',0,0,60),('A',1,-40,5),('-',0,0,100)])
    E="S.emiStart=S.t-300;S.emiOn=600;"
    case('викид: сидів в укритті',[('-',0,0,5),('S',1,-60,400),('-',0,0,60)],extra=E)
    case('викид: добіг до укриття запізно',[('-',0,0,120),('S',1,-60,100)],extra=E)
    case('викид: устиг, 40 с просто неба',[('-',0,0,70),('S',1,-60,200)],extra=E)
    case('хвилі контролера',[('-',0,0,30),('P',7,-80,10),('P',7,-80,10),('-',0,0,60)])
    case('хвиля в укритті не шкодить',[('S',1,-60,60),('S',1,-60,60)])
    case('межа зони, багато частин',[('S',1,-60,3) if i%2 else ('-',0,0,4) for i in range(160)],parts=True)
    case('датчик увімкнули пізніше',[('-',0,0,60),('-',0,0,60),('R',1,-85,30),('-',0,0,30)],lost=1)
    # запис недоступний: діє старе правило, гра не зависає
    g=new('Дим',suit=None); ev(g,"simQuiet=true;S.sensHist=S.sensAuto=sensWant=true;autoGame();S.rad=0;S.place='radWeak';S.t=gtime()-300;sensCfgCh={writeValue:async()=>{throw 1}};histCh={};sensMsg('-');0"); g.wait_for_timeout(500); print('запис не читається → стара зона 60 с:',29<=ev(g,'S.rad')<=31,ev(g,'gtime()-S.t')<=1)
    # старий датчик 0.6
    g=new('Дуб',suit=None); ev(g,"simQuiet=true;S.sensHist=false;S.sensAuto=sensWant=true;autoGame();S.rad=0;S.place='radWeak';S.t=gtime()-300;sensMsg('-');0"); print('датчик 0.6 → як раніше:',29<=ev(g,'S.rad')<=31)
    # зв'язок обірвався посеред читання, потім датчик повернувся
    g=new('Рись',suit=None); ev(g,"simQuiet=true;S.sensHist=S.sensAuto=sensWant=true;autoGame();S.rad=0;S.t=gtime()-300;sensCfgCh={writeValue:async()=>{histCh=null;throw 1}};histCh={};sensMsg('-');0"); g.wait_for_timeout(300); a=ev(g,'gtime()-S.t')>=300
    ev(g,"sensCfgCh={writeValue:async()=>{}};histCh={readValue:async()=>new TextEncoder().encode('0|0|0:200;1:40;0:60;')};gameTick();0"); g.wait_for_timeout(300); print('обрив → чекає',a,'→ після повернення дорахував',19<=ev(g,'S.rad')<=21)
    print('errors',errs)
''')
