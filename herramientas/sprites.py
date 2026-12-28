"""Genera los cuadros de animación a partir de perro.png y los mete en index.html.
Uso: python3 herramientas/sprites.py   (requiere Pillow)"""
import base64, io, math, pathlib, re
from PIL import Image, ImageDraw, ImageFilter, ImageChops

RAIZ = pathlib.Path(__file__).resolve().parent.parent
BASE = Image.open(RAIZ / 'herramientas/perro.png').convert('RGBA')
AN, AL = BASE.size
OX, OY = 18, 22                       # margen dentro de cada cuadro
CW, CH = AN + 36, AL + 32
TINTA, PARPADO = (6, 3, 32, 255), (62, 58, 66, 255)

def mascara(puntos):
    m = Image.new('L', BASE.size, 0)
    ImageDraw.Draw(m).polygon(puntos, fill=255)
    return m

def recorte(m):
    c = Image.new('RGBA', BASE.size)
    c.paste(BASE, (0, 0), ImageChops.multiply(m, BASE.split()[3].point(lambda v: 255 if v else 0)))
    return c

# nombre: (polígono, fila de la cadera, fila de la pata)
PATAS = {
    'tl': ([(21, 84), (40, 89), (40, 110), (21, 110)], 87, 108),   # trasera lejana
    'dl': ([(68, 88), (83, 84), (92, 113), (68, 113)], 87, 111),   # delantera lejana
    'tc': ([(0, 80), (22, 80), (21, 92), (16, 115), (0, 115)], 82, 111),  # trasera cercana
    'dc': ([(46, 84), (61, 84), (69, 115), (49, 115)], 84, 115),   # delantera cercana
}
M_CABEZA = mascara([(40, 0), (101, 0), (101, 61), (90, 65), (72, 67), (62, 62), (55, 56), (50, 45), (49, 32), (40, 24)])
M_COLA = mascara([(3, 49), (13, 49), (13, 58), (3, 60)])

def capas_base():
    cuerpo = BASE.copy()
    quitar = M_CABEZA.filter(ImageFilter.MinFilter(7))       # deja un borde bajo la cabeza
    ImageDraw.Draw(quitar).rectangle([38, 0, AN, 45], fill=255)
    quitar = ImageChops.lighter(quitar, mascara([(3, 49), (11, 49), (10, 56), (3, 58)]))
    for nombre, (pol, cadera, _) in PATAS.items():
        m = mascara(pol)
        d = ImageDraw.Draw(m)
        d.rectangle([0, 0, AN, cadera + 6], fill=0)          # el muslo queda en el cuerpo
        quitar = ImageChops.lighter(quitar, m)
    cuerpo.paste((0, 0, 0, 0), (0, 0), quitar)
    cuerpo.paste((0, 0, 0, 0), (0, 93, AN, AL))              # restos de patas bajo la panza
    return cuerpo

CUERPO = capas_base()

def ojos(cabeza, tipo):
    if not tipo:
        return cabeza
    c = cabeza.copy()
    d = ImageDraw.Draw(c)
    for cx, cy, r in ((69, 40, 5), (96, 37, 3)):
        d.ellipse([cx - r - 1, cy - r, cx + r, cy + r], fill=PARPADO)
        if tipo == 'cerrado':
            d.line([(cx - r, cy), (cx - r // 2, cy + 2), (cx + r // 2, cy + 2), (cx + r - 1, cy)], fill=TINTA, width=2)
        else:  # golpe: ojos en X
            for dy in (1, -1):
                d.line([(cx - r, cy - r * dy + 1), (cx + r - 1, cy + r * dy)], fill=(240, 236, 218, 255), width=2)
    return c

def deforma_pata(capa, cadera, pie, dx, sube, baja):
    """Corre la pata de forma progresiva desde la cadera: dx al costado, sube acorta."""
    out = Image.new('RGBA', (CW, CH))
    largo = pie - cadera
    esc = (largo - sube - baja) / largo
    for yd in range(CH):
        y = yd - OY - baja                    # la cadera baja junto con el cuerpo
        ys = y if y <= cadera else round(cadera + (y - cadera) / esc)
        if not 0 <= ys < AL:
            continue
        t = max(0, min(1.15, (ys - cadera) / largo))
        fila = capa.crop((0, ys, AN, ys + 1))
        out.alpha_composite(fila, (OX + round(dx * t), yd))
    return out

def limpia(f):
    """Borra astillas de 1-2 px de ancho que quedan al separar las patas (solo abajo)."""
    a = f.split()[3].point(lambda v: 255 if v else 0)
    abierto = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    zona = Image.new('L', f.size, 0)
    ImageDraw.Draw(zona).rectangle([0, OY + 88, CW, CH], fill=255)
    f.paste((0, 0, 0, 0), (0, 0), ImageChops.multiply(zona, ImageChops.subtract(a, abierto)))
    return f

def cuadro(patas, cuerpo_y=0, cabeza_y=0, cola_y=0, inclina=0.0, ojo=None):
    """patas: {nombre: (dx, sube)}; cuerpo_y positivo = agachado."""
    f = Image.new('RGBA', (CW, CH))
    def pata(n):
        pol, cadera, pie = PATAS[n]
        dx, sube = patas.get(n, (0, 0))
        f.alpha_composite(deforma_pata(recorte(mascara(pol)), cadera, pie, dx, sube, cuerpo_y))
    pata('tl'); pata('dl')
    f.alpha_composite(recorte(M_COLA), (OX, OY + cuerpo_y + cola_y))
    f.alpha_composite(CUERPO, (OX, OY + cuerpo_y))
    pata('tc'); pata('dc')
    f.alpha_composite(ojos(recorte(M_CABEZA), ojo), (OX, OY + cuerpo_y + cabeza_y))
    f = limpia(f)
    if inclina:  # inclinación por columnas: mantiene los píxeles nítidos
        g = Image.new('RGBA', (CW, CH))
        for x in range(CW):
            g.paste(f.crop((x, 0, x + 1, CH)), (x, -round((x - CW / 2) * inclina)))
        f = g
    return f

def paso(k, n=8):
    fase = 2 * math.pi * k / n
    patas = {}
    for nombre, desfase in (('tc', 0), ('dl', 0), ('tl', math.pi), ('dc', math.pi)):
        a = fase + desfase
        patas[nombre] = (round(8 * math.cos(a)), round(6 * max(0, -math.sin(a))))
    return cuadro(patas, cuerpo_y=[0, 1, 1, 0][k % 4], cabeza_y=[0, 0, 1, 1][k % 4],
                  cola_y=[0, -1, -2, -1][k % 4])

ANIM = {
    'quieto': [cuadro({}), cuadro({}, cabeza_y=1, cola_y=-2), cuadro({}, cabeza_y=1),
               cuadro({}, cola_y=-2), cuadro({}, ojo='cerrado')],
    'camina': [paso(k) for k in range(8)],
    'impulso': [cuadro({'tc': (-5, 0), 'tl': (-4, 0), 'dc': (4, 0), 'dl': (4, 0)}, cuerpo_y=6, cabeza_y=2, cola_y=1)],
    'sube': [cuadro({'tc': (-14, 2), 'tl': (-12, 2), 'dc': (10, 11), 'dl': (8, 10)}, cabeza_y=1, cola_y=2, inclina=.14)],
    'cima': [cuadro({'tc': (-9, 8), 'tl': (-7, 8), 'dc': (9, 12), 'dl': (7, 11)}, cola_y=-1)],
    'cae': [cuadro({'tc': (-10, 5), 'tl': (-8, 5), 'dc': (11, 1), 'dl': (9, 1)}, cabeza_y=-2, cola_y=-3, inclina=-.11)],
    'aterriza': [cuadro({'tc': (-7, 0), 'tl': (-5, 0), 'dc': (7, 0), 'dl': (6, 0)}, cuerpo_y=8, cabeza_y=2, cola_y=-2, ojo='cerrado')],
    'golpe': [cuadro({'tc': (-6, 0), 'dc': (8, 3), 'tl': (-3, 2), 'dl': (6, 0)}, cuerpo_y=2, ojo='x')],
}

def main():
    cuadros = [f for lista in ANIM.values() for f in lista]
    hoja = Image.new('RGBA', (CW * len(cuadros), CH))
    for i, f in enumerate(cuadros):
        hoja.paste(f, (i * CW, 0))
    buf = io.BytesIO()
    hoja.save(buf, 'PNG', optimize=True)
    indices, i = [], 0
    for nombre, lista in ANIM.items():
        indices.append(f'{nombre}: [{i}, {len(lista)}]')
        i += len(lista)
    bloque = ('// <sprites> generado por herramientas/sprites.py\n'
              f'const CW = {CW}, CH = {CH}, OX = {OX}, OY = {OY};\n'
              f'const ANIM = {{ {", ".join(indices)} }};\n'
              f"const HOJA_SRC = 'data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}';\n"
              '// </sprites>')
    ruta = RAIZ / 'index.html'
    html = re.sub(r'// <sprites>.*?// </sprites>', lambda m: bloque, ruta.read_text(), flags=re.S)
    ruta.write_text(html)

main()
