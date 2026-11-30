"""Genera la marca de Elevate (brand/*.svg) a partir del contorno real de Google Sans (fonts/google-sans-500.woff2).

La «e» es la de Google Sans Medium; la flecha y el punto se dibujan con la misma medida del trazo de la «e».
Para CAMBIAR el logo en el futuro hay dos caminos:
  1. Reemplazar a mano brand/logo.svg y brand/logo-small.svg (usar fill="currentColor") y correr: python3 build.py
  2. Cambiar los parámetros de PRINCIPAL / CHICO acá abajo y correr:  python3 tools/brand.py
Requiere (solo para generar la marca): pip install fonttools brotli skia-pathops
"""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
import pathops
from pathops import PathOp as Op

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.join(AQUI, '..')
FUENTE = os.path.join(RAIZ, 'fonts', 'google-sans-500.woff2')
H_E = 149.0; TOPE_E = 90.0; CX = 121.5          # alto de la «e» y su posición en el lienzo de trabajo

# Parámetros de las dos versiones. G = hueco entre la línea y la «e»; head_k/dot_k = tamaño de flecha y punto en múltiplos del trazo.
PRINCIPAL = dict(modo='afuera', G=14.0, head_k=2.5, dot_k=1.8, tail=28.0)     # «e» lisa con flecha y punto (sin cruces); es el logo vigente desde v2.3.0
CHICO = dict(modo='afuera', G=9.0, head_k=2.6, dot_k=1.9, tail=22.0)          # sin cruces: para favicon, notificación y tamaños de 40 px o menos

_f = TTFont(FUENTE); _gs = _f.getGlyphSet(); _cm = _f.getBestCmap()
def _bounds(ch):
    bp = BoundsPen(_gs); _gs[_cm[ord(ch)]].draw(bp); return bp.bounds
def _e():
    x0, y0, x1, y1 = _bounds('e'); s = H_E / (y1 - y0); ox = CX - (x0 + x1) / 2 * s; oy = TOPE_E + y1 * s
    p = pathops.Path(); _gs[_cm[ord('e')]].draw(TransformPen(p.getPen(), (s, 0, 0, -s, ox, oy))); return p, s
def _rect(x0, y0, x1, y1):
    p = pathops.Path(); q = p.getPen(); q.moveTo((x0, y0)); q.lineTo((x1, y0)); q.lineTo((x1, y1)); q.lineTo((x0, y1)); q.closePath(); return p
def _poly(pts):
    p = pathops.Path(); q = p.getPen(); q.moveTo(pts[0]); [q.lineTo(t) for t in pts[1:]]; q.closePath(); return p
def _circle(cx, cy, r):
    p = pathops.Path(); q = p.getPen(); k = 0.5522847498 * r
    q.moveTo((cx, cy - r)); q.curveTo((cx + k, cy - r), (cx + r, cy - k), (cx + r, cy)); q.curveTo((cx + r, cy + k), (cx + k, cy + r), (cx, cy + r))
    q.curveTo((cx - k, cy + r), (cx - r, cy + k), (cx - r, cy)); q.curveTo((cx - r, cy - k), (cx - k, cy - r), (cx, cy - r)); q.closePath(); return p
def _dilatar(p, g):
    s = pathops.Path(p); s.stroke(2 * g, pathops.LineCap.BUTT_CAP, pathops.LineJoin.ROUND_JOIN, 4); s.convertConicsToQuads(); return pathops.op(p, s, Op.UNION)
def _d(p):
    pen = SVGPathPen(None, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.')); p.draw(pen); return pen.getCommands()

def construir(modo='tejida', G=14.0, head_k=2.5, dot_k=1.8, tail=28.0):
    e, s = _e(); ex0, ey0, ex1, ey1 = e.bounds
    lx0, _, lx1, _ = _bounds('l'); W = (lx1 - lx0) * s                       # grosor del trazo de la «e» = grosor de la línea
    franja = pathops.op(e, _rect(CX - .5, -50, CX + .5, 450), Op.INTERSECTION)
    bs = sorted((c.bounds for c in franja.contours), key=lambda b: b[1]); t_bot, c0, c1, b0 = bs[0][3], bs[1][1], bs[1][3], bs[2][1]
    sp_top, sp_bot = (t_bot + c0) / 2, (c1 + b0) / 2
    head_w = head_k * W; head_h = head_w * .5; head_base = 62.0; apex = head_base - head_h
    dot_d = dot_k * W; dcy = ey1 + tail + dot_d / 2 - W * .3; bottom = dcy + dot_d / 2
    linea = pathops.op(_rect(CX - W / 2, head_base - .5, CX + W / 2, dcy), _poly([(CX, apex), (CX + head_w / 2, head_base), (CX - head_w / 2, head_base)]), Op.UNION)
    linea = pathops.op(linea, _circle(CX, dcy, dot_d / 2), Op.UNION)
    if modo == 'tejida':
        arriba = pathops.op(e, _rect(-100, -100, 400, sp_top), Op.INTERSECTION); abajo = pathops.op(e, _rect(-100, sp_bot, 400, 500), Op.INTERSECTION)
        linea = pathops.op(pathops.op(linea, _dilatar(arriba, G), Op.DIFFERENCE), _dilatar(abajo, G), Op.DIFFERENCE)
        e = pathops.op(e, _rect(CX - W / 2 - G, sp_top, CX + W / 2 + G, sp_bot), Op.DIFFERENCE)
    elif modo == 'afuera':
        linea = pathops.op(pathops.op(linea, _dilatar(e, G), Op.DIFFERENCE), _rect(-100, (ey0 + t_bot) / 2, 400, (b0 + ey1) / 2), Op.DIFFERENCE)
    else:
        raise ValueError(modo)
    return _d(pathops.op(e, linea, Op.UNION)), apex, bottom

def svg(modo, G, head_k, dot_k, tail, relleno='currentColor', pad=30.0):
    d, top, bottom = construir(modo, G, head_k, dot_k, tail); S = (bottom - top) + 2 * pad; cy = (top + bottom) / 2
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.1f %.1f %.1f %.1f" fill="%s"><path d="%s"/></svg>\n' % (CX - S / 2, cy - S / 2, S, S, relleno, d)

if __name__ == '__main__':
    os.makedirs(os.path.join(RAIZ, 'brand'), exist_ok=True)
    open(os.path.join(RAIZ, 'brand', 'logo.svg'), 'w').write(svg(**PRINCIPAL))
    open(os.path.join(RAIZ, 'brand', 'logo-small.svg'), 'w').write(svg(**CHICO))
    print('brand/logo.svg y brand/logo-small.svg listos')
