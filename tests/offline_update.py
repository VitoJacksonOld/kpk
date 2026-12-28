"""Оновлення й робота без інтернету: перехід зі старої версії, слабкий зв'язок, повністю без мережі.
KPK_OLD=/тека/зі/старою/версією — необов'язково: перевірити перехід саме з неї."""
import functools, http.server, json, os, re, shutil, tempfile, threading, time
from playwright.sync_api import sync_playwright
from start import ROOT
state = {"root": os.environ.get("KPK_OLD") or ROOT, "fail": None, "down": False}
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p): self.directory = state["root"]; return super().translate_path(p)
    def do_GET(self):
        if state["down"] or state["fail"] and re.search(state["fail"], self.path): self.close_connection = True; self.connection.close(); return
        super().do_GET()
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); U = f"http://localhost:{srv.server_port}/"
ok = lambda n, c, x="": print("OK  " if c else "FAIL", n, x)
nxt = tempfile.mkdtemp(); shutil.copytree(ROOT, nxt, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".git", "firmware", "flash", "tests"))
ver = re.search(r'KPK_VER = "([\d.]+)"', open(ROOT + "/app.js").read())[1]
build = re.search(r'app\.js\?v=([\d.]+)', open(ROOT + "/index.html").read())[1]
for f in ("index.html", "app.js", "app.css", "sw.js"):
    t = open(f"{nxt}/{f}").read().replace(f'KPK_VER = "{ver}"', 'KPK_VER = "9.99"').replace(build, "9.99"); open(f"{nxt}/{f}", "w").write(t)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 844}); g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(e.message))
    v = lambda: g.inner_text("#ver").lower()
    pics = lambda: g.evaluate("""async()=>{const l=['img/map.webp','img/avatars/a7.webp','img/frames/chem-t.webp','img/places/posts0.webp','img/suits/exo.webp','fonts/oswald-cyrillic-500.woff2'];const r=[];for(const f of l){try{r.push((await fetch(f)).ok)}catch{r.push(false)}}return r.every(Boolean)}""")
    g.goto(U); g.wait_for_timeout(3000); start = v()
    g.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('kpk-mars-demo'));s.prof=Object.assign(s.prof,{cs:'Шуруп',reg:true,locked:true,weapon:'Дробовик'});Object.assign(s,{bal:777,rad:33,faction:'Долг',trader:true,suit:{k:'MIL',dur:64},notes:{N01:{at:'10:00',read:true}},org:true,syncQ:[1]});localStorage.setItem('kpk-mars-demo',JSON.stringify(s));Storage.prototype.setItem=()=>{}}"""); g.reload(); g.wait_for_timeout(1500)
    state["root"] = ROOT; g.reload(); g.wait_for_timeout(2500); s = json.loads(g.evaluate("localStorage.getItem('kpk-mars-demo')"))
    print("було", re.sub(ver, "поточна", start), "→ поточна:", v() == "v" + ver)
    ok("стан гравця збережено", (s["bal"], s["rad"], s["faction"], s["trader"], s["suit"], s["prof"]["cs"], list(s["notes"])) == (777, 33, "Долг", True, {"k": "MIL", "dur": 64}, "Шуруп", ["N01"]))
    g.reload(); g.wait_for_timeout(4000)
    ok("старі кеші прибрано", g.evaluate("caches.keys().then(k=>k.filter(x=>/^mars-shell/.test(x)).length)") == 1)
    state["down"] = True; g.reload(); g.wait_for_timeout(2500); ok("без мережі відкривається", v() == "v" + ver); ok("без мережі є мапа, фото, рамки, шрифти", pics())
    g.click("#bnav [data-v=map]"); g.wait_for_timeout(500); g.screenshot(path="/tmp/kpk-tests/offline_map.png"); ok("битих картинок немає", g.evaluate("[...document.images].every(i=>!i.getAttribute('src')||i.naturalWidth>0)"))
    state.update(down=False, root=nxt, fail=r"app\.js"); g.reload(); g.wait_for_timeout(3000); ok("нова сторінка без коду: лишається робоча стара", v() == "v" + ver, v())
    state["fail"] = None; g.reload(); g.wait_for_timeout(3500); ok("зв'язок є: одразу нова версія", v() == "v9.99", v())
    state["down"] = True; g.reload(); g.wait_for_timeout(2500); ok("нова версія теж працює без мережі", v() == "v9.99" and pics(), v())
    print("errors", errs)
