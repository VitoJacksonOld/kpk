"""Build Ukrainian static pages from the supplied encyclopedia. Run with python-docx."""
from pathlib import Path
from html import escape as esc
from docx import Document
import re,json
root=Path(__file__).resolve().parent
d=root/'public'
def template(key): return (root/'templates'/f'{key}.html').read_text(encoding='utf8')
def write(name,data): (d/name).write_text(data,encoding='utf8')
nav=dict(timeline='Хроніка',factions='Фракції',map='Мапа',artifacts='Артефакти',rules='Правила',encyclopedia='Енциклопедія')
def header(active):
 links=''.join(f'<a href="{k}.html"'+(' aria-current="page"' if active==k else '')+f'>{v}</a>' for k,v in nav.items())
 return '<header class="top"><a class="brand" href="index.html"><span class="brand-mark">▥</span> М.А.Р.С.</a><nav aria-label="Розділи сайту">'+links+'</nav></header>'
def page(key,title,body,active=None):
 script='<script defer src="site.js"></script>' if key in ('index','map','artifacts') else ''
 write(key+'.html',f'''<!doctype html><html lang="uk"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#171812">
<title>{esc(title)} · М.А.Р.С.</title><link rel="icon" href="favicon.ico"><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="book.css">{script}</head>
<body><a class="skip" href="#main">До основного вмісту</a>{header(active or key)}
<main id="main">{body}</main><footer><div class="wrap utility-row"><a class="brand" href="index.html">М.А.Р.С.</a><a href="#main">До початку ↑</a></div></footer></body></html>''')
rules=(d/'rules.html').read_text(encoding='utf8')
write('rules.html',re.sub('<header .*?</header>',header('rules'),rules,flags=re.S))
P=Document(d/'assets/mars-encyclopedia.docx').paragraphs
p=[x.text.strip() for x in P]
assert p[286]=='Резонатор' and len(p)==347
from game4_notes import revise,enrich
revise(p)
cats={3:'sector',31:'places',38:'groups',68:'people',217:'mutants',264:'science',307:'relics',313:'events'}
names={v:p[k] for k,v in cats.items()}
groups={69:39,96:44,140:34,158:35,198:None}
rows={}
for i,s in enumerate(p):
 if i==65:continue
 if i in (66,67):
  title,body=s.split('. ',1)
  rows[i]=dict(title=title,cat='groups',group='',body=[body],links={55} if i==66 else set())
  continue
 if i in cats: cat=cats[i]; group=None
 if i in groups: group=i;continue
 if not s or i in (0,281,31,3,38,68,264,313):continue
 if i in (217,307) or P[i].style.name.startswith('Heading') or 32<=i<=37 or 282<=i<=285:
  title=s.split('. ')[0] if not P[i].style.name.startswith('Heading') else s
  row=rows[i]=dict(title=title,cat=cat,group=p[group] if group and groups[group] else '',body=[],links=set())
  if title==s:continue
 if i>2:row['body'].append(s)
slugs="""sector before accident aftermath subject arrivals zone admin citadel outskirts beacon jupiter sector7 ghost chemist bandits free expedition volia wilds peace nepal sever sivyi alpha bravo karp mendeleev ahapit shtukatur zliuka lys lima informator alona assistant hrach archi liapych zhyvchyk sova pionsky dealer siplyi buran khors lukash mutants zombies bloodsucker controller izlom kupriianov subjects experiment27 experiment8 projects x01 x3 h7 d19 resonator stabilizer neutralizer vad artifacts incident assessment questions""".split()
assert len(slugs)==len(rows),list(rows)

def link(i,label=None):return f'<a href="{urls[i]}">{esc(label or p[i] if label else rows[i]["title"])}</a>'
aliases={18:"Суб'єкт 3",260:"Суб'єкт 1|Суб'єкт 2",32:'Адмінк*',33:'Цитадел*',34:'Околиц*',35:'Маяк*',36:'Юпітер*|Контейнер',37:'Сектор 7|Секторі 7|Сектору 7',39:'Привид*',44:'Х.І.М.І.К.|Хімік*',51:'Бандит*',55:'Вільні|Вільних|Вільними|Вільним',59:'Мобільна наукова експедиція|МНЕ',63:'Воля|Волі',70:'Непал*',77:'Север*',83:'Сівий|Сівого|Сівим',89:'Альфа|Альфи',93:'Браво',97:'Карп|Карпа|Карпом',102:'Менделєєв*',108:'Агапіт*|Бурий|Бурого|Бурим|Бурому',124:'Штукатур*|Вася Штукатур*|Васі Штукатура|Васю Штукатура|Васею Штукатуром',132:'Злюка|Злюки',141:'Лис|Лиса|Лисом',149:'Ліма|Шеля',151:'Інформатор*',159:'Альон*',166:'Лаборант експедиції',168:'Грач*',176:'Арчі',183:'Ляпич*',189:'Живчик*',196:'Сова',199:'Піонськ*',202:'Дилер*',205:'Сіплий',208:'Буран*',211:'Хорс*',214:'Лукаш*',217:'мутант*',219:'зомбован*',224:'кровосос*',230:'контролер*',239:'Ізлом*|АГ-08',246:'Купріянов*',265:'Дослід* №27',273:'Дослід* №8|Філософський камінь',276:'серії «Х»',286:'Резонатор*',298:'Стабілізатор*',301:'Нейтралізатор*|ННЗП-1',304:'ВАД',307:'артефакт*'}
for i in range(282,286):aliases[i]=rows[i]['title']
aliases.update({66:'Дикі|Диких|Дикими|Диким',67:'Спокій|Спокою'})
enrich(rows,slugs,aliases)
for key,slug in [(333,'assessment'),(339,'questions'),(349,'recordings')]:
 assert slugs[list(rows).index(key)]==slug
 slugs.pop(list(rows).index(key))
 del rows[key]
 aliases.pop(key,None)
 for r in rows.values():r['links'].discard(key)
 write(f'entry-{slug}.html','<!doctype html><html lang="uk"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=encyclopedia.html?cat=events"><title>Події</title><a href="encyclopedia.html?cat=events">Події</a></html>')
rows[901]=dict(title='Муза',cat='people',group='',links={211},body=[
 'Муза була провідницею «Спокою». Вона добре знала Сектор і супроводжувала як окремих людей, так і цілі групи.',
 'Муза ходила в розвідку, передавала зібрані відомості й підтримувала побратимів у бою. Брала участь у пошуково-рятувальних операціях. На завданні могла очолити невелику групу.',
 'У досьє Музу описують як молоду дівчину невисокого зросту з каштановим волоссям.'])
slugs.append('muza')
aliases[901]='Муза|Музи|Музу|Музою|Музі'
rows[67]['body'].append('Провідниця групи Муза супроводжувала людей Сектором і брала участь у пошуково-рятувальних операціях.')
urls={i:'entry-'+slug+'.html' for i,slug in zip(rows,slugs)}
def pattern(x):
 return re.escape(x).replace(r'\*',r'\w*').replace("'", "['’ʼ]").replace(r'\-', '[-‑]?').replace('№','№ *')
rx=re.compile(r'(?<!\w)(?:'+'|'.join(f'(?P<a{i}>'+ '|'.join(map(pattern,v.split('|')))+')' for i,v in aliases.items())+r')(?!\w)',re.I)
def markup(i,text):
 def repl(m):
  j=int(m.lastgroup[1:])
  if j==i or j in rows[i]['links']:return m[0]
  rows[i]['links'].add(j)
  return link(j,m[0])
 return rx.sub(repl,esc(text,quote=False))
for i,r in rows.items():
 r['html']=''.join('<p>'+markup(i,s).replace('\n','<br>')+'</p>' for s in r['body'])
 if 282<=i<=285:r['group']='Лабораторії'
 if r['group'] and r['cat']=='people':r['links'].add(groups[next(k for k in groups if p[k]==r['group'])])
 if i==901:
  r['html']='<a href="assets/muza.jpg" target="_blank" rel="noopener"><img src="assets/muza.jpg" width="1024" height="1536" style="display:block;width:100%;max-width:340px;height:auto;margin:20px 0" alt="Муза, провідниця «Спокою»"></a>'+r['html']
 if i in (211,273):
  image,caption=('khors','Досьє Хорса · № 017-Х') if i==211 else ('stone','Досьє Філософського каменя · MARS-DOS-08-ART-01')
  r['html']+=f'<a href="assets/dossier-{image}.png" target="_blank" rel="noopener"><img style="display:block;width:100%;max-width:460px;height:auto;margin:24px 0 10px" src="assets/dossier-{image}.png" loading="lazy" alt="{caption}">Відкрити досьє в повному розмірі ↗</a>'
 if i==260:
  parts=r['html'].split('</p>')
  for n in (1,2):
   parts[n-1]+=f'<br><a href="assets/MARS-DOS-27-SUBJ-0{n}.png">Досьє Суб’єкта №{n} ↗</a>'
  r['html']='</p>'.join(parts)
 if urls[i]=='entry-pionsky.html':
  r['html']+='<p>У справі Служби безпеки Сектору Піонський ще значиться зниклим. Останнє місце перебування, вказане в досьє, — науковий комплекс «Юпітер».</p><p><a href="assets/MARS-DOS-27-SCI-01.png">Досьє Дмитра Владиславовича Піонського ↗</a></p>'
 assert r['body'],i
search='''<form class="lookup" action="encyclopedia.html" role="search"><input type="search" name="q" aria-label="Пошук в енциклопедії" placeholder="Пошук за назвою, позивним або текстом"><button class="button primary">Знайти</button></form>'''
dress={39:('ghost',32,'Мультикам, MTP, піксель та інші камуфляжі. Верх і низ в одному камуфляжі. Броня та шолом.'),44:('chemist',33,'Флектарн, DPM, «Хижак» та інші камуфляжі. Верх і низ в одному камуфляжі. Броня без шолома. Прикріпи протигаз або респіратор до спорядження.'),51:('bandit',34,''),55:('free',35,'Олива, койот, цивільний одяг або форма радянського зразка. Без броні та шолома.')}
data=[]
for i,r in rows.items():
 cat=r['cat']
 title=esc(r['title'])
 related=[j for j,t in rows.items() if i in t['links'] or j in r['links']]
 if len(related)<2: related+= [j for j,t in rows.items() if t['cat']==cat and j!=i and j not in related][:2]
 more=''.join(link(j) for j in related)
 extra=''
 if i in dress:
  photo,place,code=dress[i]
  extra=f'<h2 id="dress">Дрескод</h2><p>{code}</p><div class="looks">'+''.join(f'<img loading="lazy" src="assets/{photo}-{n}.webp" alt="{title} · приклад образу {n}">' for n in (1,2))+'</div>'
  more='<a href="factions.html">Усі ігрові фракції</a>'+more
 if cat=='places':more='<a href="map.html">Мапа Сектора</a>'+more
 if i in (314,124,348,350,286,214,141,276):more='<a href="timeline.html">Хроніка Сектору</a>'+more
 if cat=='events':more='<a href="game-4.html">Гра 4 · 13 грудня 2026</a>'+more
 if i==307:more='<a href="artifacts.html">Фотокаталог артефактів</a>'+more
 page(urls[i][:-5],r['title'],f'''<div class="wrap library"><div class="tools"><div><a href="encyclopedia.html">Енциклопедія</a>　/　<a href="encyclopedia.html?cat={cat}">{names[cat]}</a></div>{search}</div>
 <div class="reading"><article><div class="kicker">{esc(r['group'] or names[cat])}</div><h1>{title}</h1>{r['html']}{extra}</article>
 <aside><p class="kicker">Пов’язані статті</p>{more}</aside></div></div>''','encyclopedia')
 data.append([urls[i],r['title'],cat,r['group'],' '.join(r['body']),aliases.get(i,'').replace('*','')])
write('entries.js','window.book='+json.dumps(data,ensure_ascii=False)+';\n')
filters=''.join(f'<option value="{k}">{v}</option>' for k,v in names.items())
listing=''.join(f'<h2>{v}</h2><div class="shelf">'+''.join(link(i) for i,r in rows.items() if r['cat']==k)+'</div>' for k,v in names.items())
page('encyclopedia','Енциклопедія всесвіту М.А.Р.С.',f'''<div class="wrap library"><div class="splash"><p class="kicker">Архів Сектора　/　{len(rows)} статей</p><h1>Енциклопедія</h1><p>{p[1]}</p></div>
<div class="tools">{search}<select aria-label="Розділ"><option value="">Усі розділи</option>{filters}</select><a href="encyclopedia.html">Скинути</a></div>
<p id="total" role="status"></p><div id="results">{listing}</div><hr><p>{p[2]}</p><a href="timeline.html">Хроніка Сектору</a></div><script src="entries.js"></script><script src="search.js"></script>''')
def hub(title,body,tag='М.А.Р.С.'):
 return f'<div class="wrap library"><p class="kicker">{tag}</p><h1>{title}</h1>{body}</div>'
def tile(url,image,title,sub):
 return f'<a class="tile" href="{url}"><img src="assets/{image}.webp" loading="lazy" alt=""><span><small>{sub}</small>{title} ↗</span></a>'
cards=''.join(tile(urls[i],photo+'-1',p[i],rows[place]['title']) for i,(photo,place,_) in dress.items())
page('factions','Фракції',hub('Фракції',f'<div class="tiles people">{cards}</div><h2>Інші угруповання</h2><div class="shelf">{link(59)}{link(63)}{link(66)}{link(67)}</div>','Історія та дрескод'))
places=''.join(f'<div><dt>{link(i)}</dt><dd>{esc(p[i].split(". ",1)[1])}</dd></div>' for i in range(32,38))
page('map','Мапа Сектора',template('map').replace('<dialog',f'<h3>Локації на мапі</h3><dl class="locations-list">{places}</dl></div></section><dialog').replace('h2>Мапа Сектора</h2','h1>Мапа Сектора</h1'))
page('artifacts','Артефакти',template('artifacts').replace('<h2>Артефакти</h2>','<h1>Артефакти</h1>').replace('Артефакти народжуються в аномаліях і мають ціну в Секторі. Торговці платять за здобич по-різному.',link(307,'Походження та категорії артефактів')+' · '))
game=tile('game-4.html','anomaly','Гра 4 · Сектор змінюється','13 грудня 2026　/　Завершено')
write('games.html','<!doctype html><html lang="uk"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=timeline.html"><title>Хроніка Сектору</title><a href="timeline.html">Хроніка Сектору</a></html>')
page('game-4','Гра 4',hub('Сектор змінюється',f'''<p>Над ангарами дрижить повітря, а між корпусами з’являються аномалії.</p>
<div class="shelf"><a href="timeline.html">Хроніка Сектору</a>{link(314)}</div><h2>Архів гри</h2><p>Участь зі своїм спорядженням — 1 100 грн. Реєстрацію завершено 6 грудня.</p>
<div class="past">{template('game-4')}</div>''','Гра 4　/　13 грудня 2026　/　Завершено'),'timeline')
tiles=game+''.join(tile(k+'.html',img,nav[k],tag) for k,img,tag in [('encyclopedia','archive','Історія та персонажі'),('factions','ghost-2','Угруповання та дрескод'),('map','sector-map','Орієнтування'),('artifacts','artifact-05','Каталог знахідок'),('rules','rules-banner','Механіки гри')])
page('index','Закритий сектор','''<script>
const routes={map:'map',factions:'factions',artifacts:'artifacts',archive:'encyclopedia',rules:'rules','game-4':'game-4',registration:'game-4'};
const section=location.hash.slice(1);
if(Object.hasOwn(routes,section))location.replace(routes[section]+'.html');
</script>'''+template('index')+'<div class="wrap library tiles">'+tiles+'</div>')

# Preserve old bookmarks without indexing a fictional umbrella group.
write('entry-missing.html','<!doctype html><html lang="uk"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=encyclopedia.html?cat=groups"><title>Угруповання</title><a href="encyclopedia.html?cat=groups">Угруповання</a></html>')
