"""Dibuja escenario y obstáculos con el mismo estilo que el perro y los mete en index.html.
Reglas: 1 píxel dibujado = 1 píxel de pantalla, contorno de 2 px, 3 tonos por material.
Uso: python3 herramientas/escenario.py   (requiere Pillow)"""
import base64, io, pathlib, random, re
from PIL import Image, ImageChops, ImageDraw, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parent.parent
TINTA = (6, 3, 32)          # mismo contorno que el perro
LEJOS = (54, 52, 64)       # contorno suave para el fondo, así el perro resalta
CREMA, CREMA_S = (238, 234, 214), (206, 176, 150)

# ---------- Marca ----------
_LOGO = Image.open(RAIZ / 'herramientas/logo.webp').convert('RGBA').crop((48, 42, 592, 144)).split()[3]
BLANCO = (255, 255, 255)

def logo(ancho, color=BLANCO, solo_perro=False):
    """Logo de la web (o solo el bulldog) con bordes duros, sin suavizado."""
    a = _LOGO.crop((0, 0, 119, _LOGO.height)) if solo_perro else _LOGO
    a = a.resize((ancho, round(a.height * ancho / a.width)), Image.LANCZOS).point(lambda v: 255 if v > 105 else 0)
    im = Image.new('RGBA', a.size)
    im.paste(color + (255,), (0, 0), a)
    return im

def lienzo(w, h):
    im = Image.new('RGBA', (w, h))
    return im, ImageDraw.Draw(im)

def contorno(im, color=TINTA, grosor=2):
    a = im.split()[3].point(lambda v: 255 if v else 0)
    borde = ImageChops.subtract(a.filter(ImageFilter.MaxFilter(grosor * 2 + 1)), a)
    im.paste(color + (255,), (0, 0), borde)
    return im

def pieza(d, caja, base, sombra, luz, tinta=TINTA, r=0):
    """Bloque con contorno, luz a la izquierda/arriba y sombra a la derecha/abajo."""
    x0, y0, x1, y1 = caja
    d.rounded_rectangle([x0, y0, x1, y1], r, fill=tinta)
    d.rounded_rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], max(0, r - 2), fill=base)
    w, h = x1 - x0, y1 - y0
    if w > 10 and h > 8:
        d.rectangle([x1 - 2 - max(3, w // 6), y0 + 2 + r // 2, x1 - 2, y1 - 2 - r // 2], fill=sombra)
        d.rectangle([x0 + 3 + r // 3, y0 + 2 + r // 2, x0 + 3 + r // 3 + max(1, w // 12), y1 - 4 - r // 2], fill=luz)

# ---------- Obstáculos (el perro mide 116 px de alto) ----------
def bolsa():
    im, d = lienzo(48, 70)
    d.arc([12, 2, 35, 34], 180, 360, fill=TINTA, width=6)
    d.arc([14, 4, 33, 32], 180, 360, fill=(120, 118, 128), width=2)
    pieza(d, (2, 18, 45, 69), (34, 32, 40), (18, 16, 24), (72, 70, 82))
    d.rectangle([4, 20, 43, 23], fill=(72, 70, 82))
    im.alpha_composite(logo(30, solo_perro=True), (9, 31))
    d.rectangle([12, 61, 35, 62], fill=BLANCO)
    return im

def jeans():
    """Pila de jeans doblados."""
    im, d = lienzo(60, 58)
    for i, (base, sombra, luz) in enumerate([((52, 66, 100), (34, 44, 72), (86, 104, 142)),
                                             ((82, 108, 150), (56, 76, 114), (126, 154, 192)),
                                             ((40, 46, 70), (24, 28, 48), (70, 80, 112)),
                                             ((110, 140, 178), (80, 106, 146), (160, 188, 216))]):
        y, dx = 43 - i * 14, (0, 3, 1, 4)[i]
        pieza(d, (dx, y, dx + 54, y + 14), base, sombra, luz, r=5)
        for x in range(dx + 8, dx + 46, 5):
            d.line([(x, y + 10), (x + 2, y + 10)], fill=(222, 170, 96))   # costura
    d.rectangle([34, 6, 44, 10], fill=(176, 120, 80))                     # etiqueta de cuero
    return im

def caja():
    im, d = lienzo(68, 52)
    negro, osc, luz = (34, 32, 40), (18, 16, 24), (76, 74, 86)
    pieza(d, (2, 12, 65, 51), negro, osc, luz, r=2)
    pieza(d, (0, 0, 67, 15), negro, osc, luz, r=2)
    im.alpha_composite(logo(50), (9, 27))
    d.rectangle([28, 6, 39, 8], fill=BLANCO)
    return im

def cono():
    im, d = lienzo(48, 62)
    def franja(y0, y1, c, s):
        for y in range(y0, y1):
            a = int(4 + (y - 2) * 14 / 50)
            d.line([(24 - a, y), (23 + a, y)], fill=c)
            d.line([(23 + a - a // 2, y), (23 + a, y)], fill=s)
    franja(2, 53, (44, 42, 52), (24, 22, 32))
    franja(16, 26, (244, 243, 240), (188, 186, 190)); franja(36, 45, (244, 243, 240), (188, 186, 190))
    contorno(im)
    pieza(d, (0, 51, 47, 61), (44, 42, 52), (24, 22, 32), (86, 84, 96), r=3)
    return im

# ---------- Fondo ----------
def nube(w, h, semilla):
    r = random.Random(semilla)
    im, d = lienzo(w, h)
    for i in range(5):
        cx = 18 + i * (w - 36) / 4; rad = r.randint(11, 16) + (7 if i == 2 else 0)
        d.ellipse([cx - rad, h - 8 - rad * 1.5, cx + rad, h - 6], fill=BLANCO)
    d.rounded_rectangle([4, h - 20, w - 5, h - 5], 7, fill=BLANCO)
    a = im.split()[3]
    im.paste((212, 212, 216, 255), (0, 0), ImageChops.subtract(a, ImageChops.offset(a, 0, -5)))
    return contorno(im, (150, 150, 158))

def bruma(im, cuanto):
    """Aclara una capa lejana hacia el color del cielo, sin tocar la transparencia."""
    cielo = Image.new('RGBA', im.size, (232, 231, 229, 255))
    out = Image.blend(im, cielo, cuanto)
    out.putalpha(im.split()[3])
    return out

def edificios():
    """Locales con marquesina negra, como el encabezado de la web."""
    anchos = [240, 200, 250, 190, 220, 180]
    ancho, alto = sum(anchos), 250
    im, d = lienzo(ancho, alto)
    colores = [((236, 234, 230), (208, 205, 202)), ((188, 186, 188), (162, 160, 166)),
               ((216, 208, 198), (188, 180, 172)), ((160, 158, 164), (136, 134, 142))]
    altos = [240, 205, 248, 196, 232, 214]
    vidrio, osc_v, reflejo = (100, 104, 116), (78, 80, 94), (176, 180, 190)
    negro, negro_s, negro_l = (26, 25, 31), (12, 11, 16), (66, 64, 74)
    x = 0
    for i, w in enumerate(anchos):
        base, osc = colores[i % 4]; top = alto - altos[i]
        pieza(d, (x, top, x + w - 1, alto + 4), base, osc, base, LEJOS)
        pieza(d, (x, top, x + w - 1, top + 12), negro_l, negro, negro_l, LEJOS)
        for y in range(top + 24, alto - 200, 50):
            for vx in range(x + 20, x + w - 50, 56):
                pieza(d, (vx, y, vx + 34, y + 38), vidrio, osc_v, reflejo, LEJOS)
                d.line([(vx + 17, y + 2), (vx + 17, y + 36)], fill=LEJOS, width=2)
        pieza(d, (x + 8, alto - 160, x + w - 9, alto - 128), negro, negro_s, negro, LEJOS)   # marquesina
        marca = logo(112) if i % 2 == 0 else logo(34, solo_perro=True)
        im.alpha_composite(marca, (x + (w - marca.width) // 2, alto - 144 - marca.height // 2))
        pieza(d, (x + 14, alto - 120, x + 74, alto + 4), negro, negro_s, negro_l, LEJOS)      # puerta
        pieza(d, (x + 22, alto - 112, x + 66, alto - 52), vidrio, osc_v, reflejo, LEJOS)
        d.rectangle([x + 62, alto - 44, x + 66, alto - 38], fill=BLANCO)
        v0, v1 = x + 86, x + w - 15
        pieza(d, (v0, alto - 118, v1, alto - 26), (222, 220, 216), (196, 194, 194), (240, 238, 234), LEJOS)
        for k in range(v0 + 16, v1 - 30, 36):                                                # perchas con prendas
            tono = [(34, 33, 42), (86, 104, 142), BLANCO][((k - v0) // 36 + i) % 3]
            d.line([(k, alto - 104), (k + 12, alto - 110), (k + 24, alto - 104)], fill=LEJOS, width=2)
            d.polygon([(k - 2, alto - 103), (k + 26, alto - 103), (k + 28, alto - 84), (k + 22, alto - 84),
                       (k + 21, alto - 50), (k + 3, alto - 50), (k + 2, alto - 84), (k - 4, alto - 84)],
                      fill=tono, outline=LEJOS)
        d.line([(v0 + 6, alto - 108), (v1 - 6, alto - 108)], fill=LEJOS, width=2)
        x += w
    return bruma(im, .55)

def vereda_objetos():
    """Árboles, farol y banco, entre los locales y la vereda."""
    im, d = lienzo(1100, 210)
    piso = 209
    def arbol(x, semilla):
        r = random.Random(semilla)
        capa, c = lienzo(150, 150)
        for color, dx, dy, n in (((96, 104, 100), 0, 8, 16), ((124, 134, 126), -5, -2, 13), ((162, 170, 160), -12, -14, 7)):
            for _ in range(n):
                cx, cy, rad = 75 + dx + r.randint(-36, 36), 66 + dy + r.randint(-28, 28), r.randint(14, 24)
                c.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color)
        pieza(d, (x + 66, piso - 100, x + 84, piso), (98, 92, 94), (72, 68, 74), (134, 126, 124), LEJOS)
        contorno(capa, LEJOS)
        im.alpha_composite(capa, (x, piso - 200))
    def farol(x):
        pieza(d, (x + 10, piso - 180, x + 18, piso), (56, 54, 64), (34, 32, 42), (110, 108, 120), LEJOS)
        pieza(d, (x + 4, piso - 14, x + 24, piso), (56, 54, 64), (34, 32, 42), (110, 108, 120), LEJOS)
        pieza(d, (x, piso - 204, x + 28, piso - 176), BLANCO, (206, 204, 206), BLANCO, LEJOS, r=8)
    def banco(x):
        madera, osc, luz = (70, 66, 74), (44, 42, 50), (114, 110, 118)
        for px in (x + 10, x + 112):
            pieza(d, (px, piso - 62, px + 8, piso), (56, 54, 64), (34, 32, 42), (110, 108, 120), LEJOS)
        for y in (piso - 74, piso - 58, piso - 34):
            pieza(d, (x, y, x + 130, y + 12), madera, osc, luz, LEJOS, r=3)
    arbol(20, 3); farol(300); banco(450); arbol(660, 8); farol(940)
    return bruma(im, .48)

def vereda():
    im, d = lienzo(128, 62)
    d.rectangle([0, 0, 127, 61], fill=(202, 200, 198))
    d.rectangle([0, 0, 127, 2], fill=TINTA); d.rectangle([0, 3, 127, 5], fill=(244, 243, 240))
    junta = (146, 144, 150)
    for x, y0, y1 in ((0, 6, 27), (64, 6, 27), (32, 28, 30)):
        d.rectangle([x, y0, x + 1, y1], fill=junta)
    d.rectangle([0, 27, 127, 28], fill=junta)
    d.rectangle([0, 29, 127, 30], fill=(172, 170, 172)); d.rectangle([0, 31, 127, 32], fill=TINTA)
    d.rectangle([0, 33, 127, 61], fill=(52, 50, 58))
    r = random.Random(5)
    for _ in range(70):
        x, y = r.randint(0, 124), r.randint(36, 57)
        d.rectangle([x, y, x + r.randint(1, 3), y + 1], fill=r.choice([(78, 76, 86), (36, 34, 44)]))
    return im

PIEZAS = {'bolsa': bolsa(), 'cono': cono(), 'caja': caja(), 'jeans': jeans(),
          'logo_grande': logo(320), 'logo_medio': logo(264),
          'nube1': nube(120, 54, 1), 'nube2': nube(90, 44, 4),
          'edificios': edificios(), 'objetos': vereda_objetos(), 'vereda': vereda()}

def resalte(im):
    """Borde blanco de 2 px alrededor de un obstáculo, para despegarlo del fondo."""
    grande = Image.new('RGBA', (im.width + 4, im.height + 4))
    grande.paste(im, (2, 2))
    return contorno(grande, BLANCO)

for _nombre in ('bolsa', 'cono', 'caja', 'jeans'):
    PIEZAS[_nombre] = resalte(PIEZAS[_nombre])

def main():
    lineas = []
    for nombre, im in PIEZAS.items():
        buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True)
        lineas.append(f"  {nombre}: 'data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}'")
    bloque = ('// <escenario> generado por herramientas/escenario.py\nconst PIEZAS = {\n'
              + ',\n'.join(lineas) + '\n};\n// </escenario>')
    ruta = RAIZ / 'index.html'
    ruta.write_text(re.sub(r'// <escenario>.*?// </escenario>', lambda m: bloque, ruta.read_text(), flags=re.S))

main()
