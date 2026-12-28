"""Dibuja escenario y obstáculos con el mismo estilo que el perro y los mete en index.html.
Reglas: 1 píxel dibujado = 1 píxel de pantalla, contorno de 2 px, 3 tonos por material.
Uso: python3 herramientas/escenario.py   (requiere Pillow)"""
import base64, io, pathlib, random, re
from PIL import Image, ImageChops, ImageDraw, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parent.parent
TINTA = (6, 3, 32)          # mismo contorno que el perro
LEJOS = (62, 66, 108)       # contorno suave para el fondo, así el perro resalta
CREMA, CREMA_S = (238, 234, 214), (206, 176, 150)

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
def hidrante():
    im, d = lienzo(48, 70)
    rojo, osc, luz = (206, 58, 62), (142, 34, 52), (240, 122, 104)
    pieza(d, (19, 0, 28, 8), osc, (100, 24, 44), rojo, r=2)
    pieza(d, (11, 6, 36, 22), rojo, osc, luz, r=8)
    pieza(d, (8, 20, 39, 27), rojo, osc, luz, r=2)
    pieza(d, (12, 26, 35, 61), rojo, osc, luz)
    for x in (2, 34):
        pieza(d, (x, 32, x + 11, 49), rojo, osc, luz, r=3)
    d.ellipse([16, 33, 31, 48], fill=TINTA); d.ellipse([18, 35, 29, 46], fill=(240, 190, 76))
    d.rectangle([22, 39, 25, 42], fill=(150, 100, 40)); d.rectangle([20, 37, 22, 38], fill=CREMA)
    pieza(d, (6, 59, 41, 69), osc, (100, 24, 44), rojo, r=2)
    return im

def cono():
    im, d = lienzo(48, 62)
    def tramo(y0, y1, c, s):
        an = lambda y: 4 + (y - 2) * 14 / 50
        for y in range(y0, y1):
            a = int(an(y))
            d.line([(24 - a, y), (23 + a, y)], fill=c)
            d.line([(23 + a - a // 2, y), (23 + a, y)], fill=s)
    naranja, osc = (232, 112, 48), (170, 68, 44)
    tramo(2, 53, naranja, osc); tramo(16, 26, CREMA, CREMA_S); tramo(36, 45, CREMA, CREMA_S)
    for y in range(6, 50): d.point((24 - int((4 + (y - 2) * 14 / 50) * .55), y), fill=(255, 176, 110))
    contorno(im)
    pieza(d, (0, 51, 47, 61), naranja, osc, (255, 176, 110), r=3)
    return im

def caja():
    im, d = lienzo(68, 52)
    carton, osc, luz = (190, 140, 98), (142, 98, 80), (220, 176, 128)
    pieza(d, (0, 10, 67, 51), carton, osc, luz, r=2)
    pieza(d, (0, 0, 67, 13), luz, carton, CREMA_S, r=2)
    d.rectangle([28, 2, 39, 30], fill=CREMA_S); d.rectangle([28, 2, 30, 30], fill=CREMA)
    d.line([(2, 12), (65, 12)], fill=TINTA, width=2)
    for x in (8, 17):  # flechas de "este lado arriba"
        d.polygon([(x, 38), (x + 3, 33), (x + 6, 38)], fill=TINTA); d.rectangle([x + 2, 38, x + 4, 44], fill=TINTA)
    d.rectangle([44, 40, 58, 41], fill=osc); d.rectangle([44, 44, 54, 45], fill=osc)
    return im

def tacho():
    im, d = lienzo(46, 74)
    gris, osc, luz = (116, 122, 142), (74, 74, 100), (178, 184, 196)
    pieza(d, (16, 0, 29, 8), osc, TINTA, gris, r=3)
    pieza(d, (1, 6, 44, 18), gris, osc, luz, r=5)
    pieza(d, (5, 17, 40, 73), gris, osc, luz, r=4)
    for x in (16, 24, 31):
        d.rectangle([x, 24, x + 2, 65], fill=osc); d.rectangle([x + 3, 24, x + 3, 65], fill=luz)
    return im

# ---------- Fondo ----------
def nube(w, h, semilla):
    r = random.Random(semilla)
    im, d = lienzo(w, h)
    for i in range(5):
        cx = 18 + i * (w - 36) / 4; rad = r.randint(11, 16) + (7 if i == 2 else 0)
        d.ellipse([cx - rad, h - 8 - rad * 1.5, cx + rad, h - 6], fill=(240, 242, 236))
    d.rounded_rectangle([4, h - 20, w - 5, h - 5], 7, fill=(240, 242, 236))
    a = im.split()[3]
    sombra = ImageChops.subtract(a, ImageChops.offset(a, 0, -5))
    im.paste((188, 208, 232, 255), (0, 0), sombra)
    return contorno(im, (116, 146, 190))

def bruma(im, cuanto):
    """Aclara una capa lejana hacia el color del cielo, sin tocar la transparencia."""
    cielo = Image.new('RGBA', im.size, (190, 212, 232, 255))
    out = Image.blend(im, cielo, cuanto)
    out.putalpha(im.split()[3])
    return out

def edificios():
    """Locales a la escala del perro: las puertas son más altas que él."""
    ancho, alto = 1280, 250
    im, d = lienzo(ancho, alto)
    colores = [((186, 132, 130), (150, 102, 118)), ((158, 166, 190), (122, 126, 162)),
               ((210, 188, 160), (176, 148, 140)), ((134, 160, 152), (100, 124, 134))]
    altos = [248, 205, 232, 190, 244, 214]
    vidrio, reflejo, marco = (92, 118, 164), (150, 184, 212), CREMA_S
    x = 0
    for i, w in enumerate([220, 200, 230, 190, 240, 200]):
        base, osc = colores[i % 4]; top = alto - altos[i]
        pieza(d, (x, top, x + w - 1, alto + 4), base, osc, base, LEJOS)
        pieza(d, (x, top, x + w - 1, top + 12), marco, osc, CREMA, LEJOS)
        for y in range(top + 24, alto - 200, 50):                       # ventanas de arriba
            for vx in range(x + 20, x + w - 50, 56):
                pieza(d, (vx, y, vx + 34, y + 38), vidrio, (70, 92, 140), reflejo, LEJOS)
                d.line([(vx + 17, y + 2), (vx + 17, y + 36)], fill=LEJOS, width=2)
                pieza(d, (vx - 3, y + 36, vx + 37, y + 43), marco, osc, CREMA, LEJOS)
        toldo = [(190, 72, 82), (62, 110, 128), (196, 140, 70)][i % 3]
        pieza(d, (x + 14, alto - 132, x + 78, alto + 4), (112, 78, 86), (84, 58, 76), (146, 106, 104), LEJOS)  # puerta
        pieza(d, (x + 24, alto - 122, x + 68, alto - 66), vidrio, (70, 92, 140), reflejo, LEJOS)
        d.rectangle([x + 66, alto - 52, x + 70, alto - 46], fill=(240, 190, 76))
        pieza(d, (x + 90, alto - 116, x + w - 15, alto - 30), vidrio, (70, 92, 140), reflejo, LEJOS)  # vidriera
        for k in range(14):
            d.line([(x + 108 + k, alto - 108 + k * 0), (x + 100 + k, alto - 82)], fill=reflejo) if k % 5 < 2 else None
        for k in range(x + 8, x + w - 20, 20):                           # toldo a rayas
            color = toldo if (k - x - 8) // 20 % 2 == 0 else CREMA
            d.rectangle([k, alto - 156, k + 19, alto - 138], fill=color)
            d.ellipse([k, alto - 146, k + 19, alto - 130], fill=color)
        d.line([(x + 8, alto - 158), (x + 8 + ((w - 29) // 20 + 1) * 20, alto - 158)], fill=LEJOS, width=3)
        x += w
    return bruma(im, .22)

def vereda_objetos():
    """Árboles, farol y banco, entre los locales y la vereda."""
    im, d = lienzo(1100, 210)
    piso = 209
    def arbol(x, semilla):
        r = random.Random(semilla)
        capa, c = lienzo(150, 150)
        for color, dx, dy, n in (((60, 104, 92), 0, 8, 16), ((86, 138, 96), -5, -2, 13), ((128, 172, 108), -12, -14, 7)):
            for _ in range(n):
                cx, cy, rad = 75 + dx + r.randint(-36, 36), 66 + dy + r.randint(-28, 28), r.randint(14, 24)
                c.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color)
        pieza(d, (x + 66, piso - 100, x + 84, piso), (130, 90, 84), (94, 62, 72), (170, 128, 104), LEJOS)
        contorno(capa, LEJOS)
        im.alpha_composite(capa, (x, piso - 200))
    def farol(x):
        pieza(d, (x + 10, piso - 180, x + 18, piso), (84, 88, 120), (62, 66, 96), (140, 146, 170), LEJOS)
        pieza(d, (x + 4, piso - 14, x + 24, piso), (84, 88, 120), (62, 66, 96), (140, 146, 170), LEJOS)
        pieza(d, (x, piso - 204, x + 28, piso - 176), (250, 222, 140), (226, 178, 100), CREMA, LEJOS, r=8)
    def banco(x):
        madera, osc, luz = (168, 112, 86), (126, 80, 78), (206, 154, 112)
        for px in (x + 10, x + 112):
            pieza(d, (px, piso - 62, px + 8, piso), (84, 88, 120), (62, 66, 96), (140, 146, 170), LEJOS)
        for y in (piso - 74, piso - 58, piso - 34):
            pieza(d, (x, y, x + 130, y + 12), madera, osc, luz, LEJOS, r=3)
    arbol(20, 3); farol(300); banco(450); arbol(660, 8); farol(940)
    return im

def vereda():
    im, d = lienzo(128, 62)
    d.rectangle([0, 0, 127, 61], fill=(196, 188, 180))
    d.rectangle([0, 0, 127, 2], fill=TINTA); d.rectangle([0, 3, 127, 5], fill=CREMA)
    for x, y0, y1 in ((0, 6, 27), (64, 6, 27), (32, 28, 30)):
        d.rectangle([x, y0, x + 1, y1], fill=(140, 128, 140))
    d.rectangle([0, 27, 127, 28], fill=(140, 128, 140))
    d.rectangle([0, 29, 127, 30], fill=CREMA_S); d.rectangle([0, 31, 127, 32], fill=TINTA)
    d.rectangle([0, 33, 127, 61], fill=(96, 90, 112))
    r = random.Random(5)
    for _ in range(70):
        x, y = r.randint(0, 124), r.randint(36, 55)
        d.rectangle([x, y, x + r.randint(1, 3), y + 1], fill=r.choice([(120, 112, 132), (78, 72, 98)]))
    return im

PIEZAS = {'hidrante': hidrante(), 'cono': cono(), 'caja': caja(), 'tacho': tacho(),
          'nube1': nube(120, 54, 1), 'nube2': nube(90, 44, 4),
          'edificios': edificios(), 'objetos': vereda_objetos(), 'vereda': vereda()}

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
