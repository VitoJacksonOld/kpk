"""Усі автоперевірки КПК: python3 tests/run.py [назва …]
Потрібно: pip install playwright && playwright install chromium; KPK_ORG_KEY=/шлях/до/ключа.json (ключ — поза репозиторієм).
Кожна перевірка друкує, що бачить гравець; результат порівнюється з tests/expected/. Оновити еталон: --save.
finder імітує шум сигналу, тому його числа щоразу трохи інші; у simulator залежить від секунди рядок «near»."""
import difflib, functools, http.server, os, pathlib, re, subprocess, sys, threading, time
D = pathlib.Path(__file__).resolve().parent; E = D / "expected"; E.mkdir(exist_ok=True)
args = [a for a in sys.argv[1:] if a != "--save"]; bad = 0
cases = {f.stem for f in D.glob("*.py")} - {"start", "run"}
if not cases or set(args) - cases: sys.exit("Unknown or empty scenario selection")
if not os.environ.get("KPK_ORG_KEY"): sys.exit("Вкажи KPK_ORG_KEY: шлях до файла з ключем організатора")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8766), functools.partial(Quiet, directory=str(D.parent)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def norm(t):   # час, випадкові ID й підписи щоразу інші
    t = "\n".join(l for l in t.splitlines() if not re.search(r"\[agent-proxy\]|script\.goo|README|If a host|llowed", l))
    t = re.sub(r"\b\d{1,2}:\d\d(:\d\d)?\b", "ЧЧ:ХХ", t); t = re.sub(r"MARS\|[^\s'\"]+", "MARS|…", t); t = re.sub(r"\|[0-9A-Z]{4,6}(?=\s|$)", "|ПІДПИС", t); t = re.sub(r"№SIM\w+|через мс: \d+|vodkaUntil-t -\d+|selftest s [\d.]+|версія V[\d.]+|\bv\d(?:\.\d\d)?\b", "…", t); return re.sub(r"\b(?=[A-Z2-9]*[A-Z])[A-HJ-NP-Z2-9]{5}\b", "ІДЕНТ", t) + "\n"
for f in sorted(D.glob("*.py")):
    if f.stem in ("run", "start") or args and f.stem not in args: continue
    t0 = time.time(); r = subprocess.run([sys.executable, str(f)], capture_output=True, text=True, timeout=240); out = norm(r.stdout); e = E / (f.stem + ".txt")
    if r.returncode: bad += 1; print("✗", f.stem, r.stderr.strip().splitlines()[-1:]); continue
    if "--save" in sys.argv: e.write_text(out)
    d = [l for l in difflib.unified_diff(e.read_text().splitlines() if e.exists() else [], out.splitlines(), lineterm="", n=0) if l[:1] in "+-" and l[:3] not in ("+++", "---")]
    print("✗" if d else "✓", f.stem, f"{time.time() - t0:.0f} с"); bad += bool(d); [print("    ", l[:230]) for l in d[:12]]
print("Усе гаразд" if not bad else f"Відрізняється перевірок: {bad}"); sys.exit(bool(bad))
