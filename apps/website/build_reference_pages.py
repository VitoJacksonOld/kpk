"""Publish the supplied rulebook and encyclopedia as navigable HTML."""

from html import escape
from pathlib import Path
from shutil import copyfile

from docx import Document


ROOT = Path(__file__).resolve().parent
DIST = ROOT / "public"
SOURCES = Path.home() / "Downloads" / "38833FF26BA1D.UnigramPreview_g9c9v27vpyspw!App"
RULES = SOURCES / "Проєкт_МАРС_ _механіки_та_правила_13.docx"


def document_page(slug, title, subtitle, intro, sections, source, artwork=""):
    """Use the same reading layout for both reference works."""
    nav = "".join(
        f'<li><a href="#section-{i}">{escape(heading)}</a></li>'
        for i, (heading, _) in enumerate(sections, 1)
    )
    body = "\n".join(
        f'<section id="section-{i}"><h2>{escape(heading)}</h2>{"".join(blocks)}</section>'
        for i, (heading, blocks) in enumerate(sections, 1)
    )
    banner = ('    <img class="reference-banner" src="./assets/rules-banner.webp" '
              'width="1600" height="533" alt="">\n') if slug == "rules" else ""
    header_class = "reference-head reference-head-banner" if banner else "reference-head"
    title_attribute = ' class="visually-hidden"' if banner else ""
    html = f"""<!doctype html>
<html lang="uk">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#171812">
  <meta name="description" content="{escape(title)} — М.А.Р.С.">
  <title>{escape(title)} · М.А.Р.С.</title>
  <link rel="icon" href="./favicon.ico" sizes="16x16 32x32 48x48 64x64">
  <link rel="stylesheet" href="./styles.css">
</head>
<body>
  <a class="skip" href="#reference">До основного вмісту</a>
  <header class="top">
    <a class="brand" href="./"><span class="brand-mark" aria-hidden="true">▥</span> М.А.Р.С.</a>
    <nav aria-label="Розділи сайту">
      <a href="./games.html">Ігри</a><a href="./#factions">Фракції</a><a href="./#map">Мапа</a><a href="./#artifacts">Артефакти</a>
      <a href="./rules.html"{' aria-current="page"' if slug == "rules" else ""}>Правила</a>
      <a href="./encyclopedia.html"{' aria-current="page"' if slug == "encyclopedia" else ""}>Енциклопедія</a>
    </nav>
  </header>
  <main id="reference" class="wrap reference">
{banner}    <div class="{header_class}">
      <div><p class="kicker">{escape(subtitle)}</p><h1{title_attribute}>{escape(title)}</h1>{intro}
      <a class="button" href="./assets/{source[0]}" download>Завантажити оригінал · {source[1]}</a></div>
      {artwork}
    </div>
    <div class="reading-layout">
      <aside><nav aria-label="Зміст документа" class="contents"><h2>Зміст</h2><ul>{nav}</ul></nav></aside>
      <article class="reference-body">{body}</article>
    </div>
  </main>
  <footer><div class="wrap utility-row"><a class="brand" href="./">М.А.Р.С.</a><a href="#reference">До початку сторінки</a></div></footer>
</body>
</html>
"""
    (DIST / f"{slug}.html").write_text(html, encoding="utf-8")


def rules_page():
    doc = Document(RULES)
    sections = []
    intro = []
    for p in doc.paragraphs:
        value = p.text.strip()
        if not value:
            continue
        if p.style.name == "Heading 1":
            sections.append((value, []))
        elif sections:
            tag = "h3" if p.style.name == "Heading 2" else "p"
            sections[-1][1].append(f"<{tag}>{escape(value)}</{tag}>")
        else:
            intro.append(value)
    assert len(sections) == 12 and len(intro) == 3
    document_page("rules", "Правила гри", intro[0], f"<p>{escape(intro[1])}</p><p>{escape(intro[2])}</p>",
                  sections, ("mars-rules.docx", "DOCX"))



rules_page()
import build_book
