"""Спільний початок автоперевірок: шляхи, ключ організатора, гравець у тестовому браузері."""
import os, pathlib
ROOT = str(pathlib.Path(__file__).resolve().parent.parent)
OUT = os.environ.get("KPK_TEST_OUT", "/tmp/kpk-tests"); os.makedirs(OUT, exist_ok=True)   # сюди лягають знімки екрана
_k = os.environ.get("KPK_ORG_KEY", "")   # шлях до файла з ключем організатора. Сам ключ у репозиторій не класти!
KEY = open(_k).read() if _k else None
# код, який кожна перевірка виконує першим; далі в ній доступні new(), scan(), cam(), st(), errs
PRE = r'''import json,time
from playwright.sync_api import sync_playwright
U='http://localhost:8766/index.html'
from start import KEY, ROOT as _ROOT, OUT
import re as _re
JS=_re.sub(r'(const KPK_VER = "[\d.]+")',r'\1; window.__ev = c => eval(c); void 0',open(_ROOT+'/app.js',encoding='utf8').read(),count=1)   # міст до внутрішніх функцій КПК
def st(pg): return json.loads(pg.evaluate("localStorage.getItem('kpk-mars-demo')"))
SPY="""window.__qr={};const w=()=>{if(!window.qrcode||window.qrcode.__s)return;const o=window.qrcode;const n=function(){const q=o.apply(this,arguments),a=q.addData,c=q.createImgTag;let t='';q.addData=function(x){t+=x;return a.apply(q,arguments)};q.createImgTag=function(){window.__last=t;(window.__all=window.__all||[]).push(t);return c.apply(q,arguments)};return q};Object.assign(n,o);n.__s=1;window.qrcode=n};document.addEventListener('DOMContentLoaded',w);const iv=setInterval(w,1);"""
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def new(name,w=390,h=844,org=False,**kw):
        pg=b.new_context(viewport={'width':w,'height':h},service_workers='block').new_page(); pg.on('pageerror',lambda e:errs.append(name+': '+e.message)); pg.on('dialog',lambda d:(errs.append('dialog '+d.message),d.accept())); pg.add_init_script(SPY)
        pg.route(_re.compile(r'/fonts/'),lambda r:r.abort()); pg.route(_re.compile(r'/app\.js'),lambda r:r.fulfill(content_type='text/javascript; charset=utf-8',body=JS))
        pg.goto(U); pg.wait_for_timeout(400)
        pg.evaluate("""([kw,n,k])=>{const s=JSON.parse(localStorage.getItem('kpk-mars-demo')||'{}');s.prof=Object.assign(s.prof||{},{cs:n,reg:true,locked:true});Object.assign(s,kw);localStorage.setItem('kpk-mars-demo',JSON.stringify(s));if(k)localStorage.setItem('kpk-org-key',k);Storage.prototype.setItem=()=>{}}""",[kw,name,KEY if org else None])
        pg.reload(); pg.wait_for_timeout(1300); return pg
    def go(pg,v):   # відкрити екран так само, як це робить кнопка
        pg.evaluate('v=>{window.__v=v;__ev("tab(window.__v)")}',v); pg.wait_for_timeout(200)
    def repair(pg):   # ремонт: костюм → екран «Екіпіювання» → «Ремонт»
        go(pg,'state'); pg.click('#suitPic'); pg.wait_for_timeout(150); pg.click('#suitRep')
    def scan(pg,c):
        pg.evaluate('c=>{window.__c=c;__ev("scanIn(window.__c)")}',c); pg.wait_for_timeout(350); pg.evaluate("document.getElementById('resBox').hidden=true")
    def cam(pg,sel,c):  # камера повертає код
        pg.evaluate("c=>{window.jsQR=()=>({data:c});const cv=document.createElement('canvas');cv.width=cv.height=64;cv.getContext('2d').fillRect(0,0,64,64);navigator.mediaDevices.getUserMedia=async()=>cv.captureStream(5);const x=cv.getContext('2d');setInterval(()=>{x.fillStyle='#'+Math.random().toString(16).slice(2,5);x.fillRect(0,0,64,64)},60)}",c)
        pg.click(sel); pg.wait_for_timeout(900)
'''
