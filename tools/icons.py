"""Dibuja los íconos de Elevate: tres chevrones dorados que suben, con un brillo. Uso: python3 tools/icons.py"""
import os
from PIL import Image, ImageDraw, ImageFilter
AQUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(AQUI, '..', 'icons')
S = 1024
def icono(fondo=True, escala=1.0, mono=False):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    if fondo:
        d = ImageDraw.Draw(im); d.rounded_rectangle((0, 0, S, S), 220, fill=(24, 22, 38))
        glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse((300, 140, 724, 520), fill=(242, 184, 75, 110))
        im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(90)))
    d = ImageDraw.Draw(im)
    c = lambda x: int(S / 2 + (x - S / 2) * escala)
    colores = [(122, 86, 34), (196, 140, 52), (255, 217, 138)] if not mono else [(255, 255, 255)] * 3
    for i, y in enumerate((760, 590, 420)):     # de abajo (tenue) a arriba (brillante)
        w, h, g = 300, 170, 78
        d.polygon([(c(512 - w), c(y + h - 60)), (c(512), c(y - 60)), (c(512 + w), c(y + h - 60)), (c(512 + w), c(y + h - 60 + g)), (c(512), c(y - 60 + g)), (c(512 - w), c(y + h - 60 + g))], fill=colores[i])
    x, y, r = 760, 230, 34
    d.polygon([(c(x), c(y - r * 2)), (c(x + r // 2), c(y - r // 2)), (c(x + r * 2), c(y)), (c(x + r // 2), c(y + r // 2)), (c(x), c(y + r * 2)), (c(x - r // 2), c(y + r // 2)), (c(x - r * 2), c(y)), (c(x - r // 2), c(y - r // 2))], fill=colores[2])
    return im
os.makedirs(OUT, exist_ok=True)
a = icono(); a.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icon-512.png')); a.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'))
m = Image.alpha_composite(Image.new('RGBA', (S, S), (24, 22, 38, 255)), icono(True, .78)); m.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'maskable-512.png'))
icono(False, 1.0, True).resize((96, 96), Image.LANCZOS).save(os.path.join(OUT, 'badge-96.png'))
print('íconos listos')
