"""Ev Kasasi ikonlari: native/logo.png (beyaz zeminli kare) -> Android mipmap + web ikonlari.
Kullanim: python3 tools/mkicons.py android <res_dir>   |   python3 tools/mkicons.py web <web_dir>"""
import os, sys
from PIL import Image, ImageDraw
LOGO = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "native", "logo.png")).convert("RGB")

def tile(size, shape, scale):
    k = 4; n = size * k
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fill = (255, 255, 255, 255)
    if shape == "round": d.ellipse([0, 0, n - 1, n - 1], fill=fill)
    elif shape == "square": d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * .22), fill=fill)
    else: d.rectangle([0, 0, n - 1, n - 1], fill=fill)
    L = LOGO.resize((int(n * scale), int(n * scale)), Image.LANCZOS)
    im.paste(L, ((n - L.width) // 2, (n - L.height) // 2))
    return im.resize((size, size), Image.LANCZOS)

def android(RES):
    for dpi, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        out = os.path.join(RES, "mipmap-" + dpi); os.makedirs(out, exist_ok=True)
        tile(px, "square", .86).save(os.path.join(out, "ic_launcher.png"))
        tile(px, "round", .80).save(os.path.join(out, "ic_launcher_round.png"))
        # adaptive on-plan: guvenli alan %61, logo %58
        tile(round(px * 108 / 48), "full", .58).save(os.path.join(out, "ic_launcher_foreground.png"))
    os.makedirs(os.path.join(RES, "values"), exist_ok=True)
    open(os.path.join(RES, "values", "ic_launcher_background.xml"), "w").write(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFFFFF</color>\n</resources>\n')

def web(D):
    tile(192, "full", .78).convert("RGB").save(os.path.join(D, "icon-192.png"))
    tile(512, "full", .78).convert("RGB").save(os.path.join(D, "icon-512.png"))
    tile(180, "full", .86).convert("RGB").save(os.path.join(D, "apple-touch-icon.png"))

if __name__ == "__main__":
    {"android": android, "web": web}[sys.argv[1]](sys.argv[2]); print("ikonlar tamam", sys.argv[1])
