"""Чим відрізняються дві теки знімків: python3 tests/look/compare.py <еталон> <нове>"""
import sys, pathlib
from PIL import Image, ImageChops
a, b = map(pathlib.Path, sys.argv[1:3]); bad = 0
names = {f.name for f in a.glob("*.png")}
if not names or names != {f.name for f in b.glob("*.png")}: sys.exit("Missing or unexpected screenshots")
for f in sorted(a.glob("*.png")):
    g = b / f.name
    if not g.exists(): print("немає", f.name); bad += 1; continue
    x, y = Image.open(f).convert("RGB"), Image.open(g).convert("RGB")
    if x.size != y.size: print("розмір", f.name); bad += 1; continue
    d = ImageChops.difference(x, y).convert("L").point(lambda v: 255 if v > 14 else 0); n = d.histogram()[255]
    if n > 25: print(f"{f.stem}: {100 * n / (x.width * x.height):.2f} % у {d.getbbox()}"); bad += 1
print("Знімки однакові" if not bad else f"Відрізняються: {bad}"); sys.exit(bool(bad))
