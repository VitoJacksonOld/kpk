from pathlib import Path
from shutil import copyfile
from io import BytesIO

from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter
from pypdf.generic import EncodedStreamObject, NameObject, NumberObject


ROOT = Path(__file__).resolve().parent
DIST = ROOT / "public" / "assets"
TEMP = Path.home() / "AppData" / "Local" / "Temp"
DOWNLOADS = Path.home() / "Downloads" / "38833FF26BA1D.UnigramPreview_g9c9v27vpyspw!App"
FILES = {
    "cover": "6f3f7486-5ee3-4cac-b8d6-c0a43cea6fd7",
    "anomaly": "4214cc6f-2807-4dcd-8265-1b2319de905b",
    "archive": "04f1d463-189c-48d3-9876-2cb7469c0ef3",
    "ghost-1": "8441c0bf-e062-43e2-b943-881971ec021c",
    "ghost-2": "1a1d9afe-a9e2-4b25-84b3-bf3df29a13b2",
    "chemist-1": "4676cb13-db8a-432c-8bd0-86a3e5ccf56c",
    "chemist-2": "312a5ea5-071d-480a-9718-3bcd9f5638e4",
    "bandit-1": "2f636f35-cb10-4045-8fa0-43e9ee55c00b",
    "bandit-2": "908d094f-a97a-4bce-bb5c-54a5ca817b45",
    "free-1": "1ec8aba7-a928-4e16-a431-29af66fb340a",
    "free-2": "8aee0ae4-9390-499e-9c72-faaeb21854d3",
}
SHEETS = [
    "b32c2ef1-a53d-4b25-be60-16877cfa47dd",
    "100131c8-7914-4f31-98b0-67d688dc882a",
    "a3534eaf-6736-4555-a6c2-ad2f63f3b5cd",
]


def original(identifier):
    return Image.open(TEMP / f"codex-clipboard-{identifier}.png").convert("RGB")


def webp(image, name, max_width, quality=82):
    if image.width > max_width:
        image = image.resize((max_width, round(image.height * max_width / image.width)), Image.Resampling.LANCZOS)
    image.save(DIST / f"{name}.webp", quality=quality, method=6)


def write_favicon(path):
    icon = Image.new("RGBA", (256, 256))
    draw = ImageDraw.Draw(icon)
    draw.rounded_rectangle((5, 5, 250, 250), radius=48, fill="#171812")
    draw.polygon(
        [(44, 198), (44, 121), (92, 95), (92, 125), (141, 97), (141, 124),
         (178, 124), (186, 52), (207, 52), (215, 198)],
        fill="#e3ab56",
    )
    for x in (64, 107, 150):
        draw.rectangle((x, 152, x + 21, 170), fill="#171812")
    icon.save(path, sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


DIST.mkdir(parents=True, exist_ok=True)
for name, identifier in FILES.items():
    size = 1254 if name == "cover" else 1050 if name == "anomaly" else 800
    webp(original(identifier), name, size)
webp(original(FILES["cover"]), "cover-mobile", 720)
webp(original("941c7081-8561-4f8f-be33-e2603dec0502"), "rules-banner", 1600, 86)
write_favicon(DIST.parent / "favicon.ico")
copyfile(ROOT.parent / "outputs" / "MARS-cover-anomaly-loop.mp4", DIST / "cover-anomaly-loop.mp4")
copyfile(Path.home() / "Desktop" / "радіо М.А.Р.С. демо.mp3", DIST / "mars-radio-demo.mp3")

for sheet_index, identifier in enumerate(SHEETS):
    image = original(identifier)
    for card in range(6):
        x, y = card % 3 * image.width // 3, card // 3 * image.height // 2
        crop = image.crop((x + 12, y + 72, x + image.width // 3 - 12, y + 416))
        webp(crop, f"artifact-{sheet_index * 6 + card + 1:02}", 490)

map_image = Image.open(ROOT.parent / "outputs" / "MARS-map-4x-print.png").convert("RGB")
webp(map_image, "sector-map", 1400, 87)
webp(map_image, "sector-map-wide", 2400, 88)
webp(map_image, "sector-map-full", 4200, 91)
# Keep the A0 page and image placement from the approved file. Re-encode the
# embedded map at its full pixel dimensions to fit the hosting file-size limit.
original_pdf = ROOT.parent / "outputs" / "MARS-map-A0-landscape.pdf"
source = PdfReader(original_pdf)
writer = PdfWriter(clone_from=source)
images = writer.pages[0]["/Resources"]["/XObject"]
assert len(images) == 1
image_key = next(iter(images))
embedded = images[image_key]
assert (int(embedded["/Width"]), int(embedded["/Height"])) == map_image.size
payload = BytesIO()
map_image.save(payload, format="JPEG", quality=98, subsampling=0, optimize=True)
image = EncodedStreamObject()
image._data = payload.getvalue()
image.update({
    NameObject("/Type"): NameObject("/XObject"),
    NameObject("/Subtype"): NameObject("/Image"),
    NameObject("/Filter"): NameObject("/DCTDecode"),
    NameObject("/ColorSpace"): NameObject("/DeviceRGB"),
    NameObject("/Width"): NumberObject(map_image.width),
    NameObject("/Height"): NumberObject(map_image.height),
    NameObject("/BitsPerComponent"): NumberObject(8),
})
writer._replace_object(images.raw_get(image_key), image)
writer.write(DIST / "mars-map-a0.pdf")
assert (DIST / "mars-map-a0.pdf").stat().st_size < 25 * 1024 * 1024
copyfile(DOWNLOADS / "Проєкт_МАРС_ _механіки_та_правила_13.docx", DIST / "mars-rules.docx")
