"""Cuadros de la pantalla previa (primer plano del perro lamiéndose) a partir de cerca.png.
Uso: python3 herramientas/portada.py   (requiere Pillow)"""
import base64, io, pathlib, re
from PIL import Image, ImageChops, ImageDraw, ImageFilter

RAIZ = pathlib.Path(__file__).resolve().parent.parent
BASE = Image.open(RAIZ / 'herramientas/cerca.png').convert('RGBA')
TINTA = (2, 1, 34, 255)
CREMA, SOMBRA, PLIEGUE = (238, 233, 213, 255), (204, 174, 151, 255), (126, 92, 94, 255)
ROSA, ROSA_LUZ, ROSA_OSC = (228, 128, 130, 255), (244, 170, 164, 255), (174, 76, 92, 255)

def boca_cerrada():
    """Borra la lengua original y dibuja el hocico cerrado."""
    im = BASE.copy()
    d = ImageDraw.Draw(im)
    d.polygon([(105, 98), (115, 98), (119, 101), (119, 108), (114, 112), (101, 112), (99, 108), (102, 104)], fill=CREMA)
    d.polygon([(99, 108), (108, 105), (118, 108), (115, 112), (101, 112)], fill=SOMBRA)
    d.line([(108, 96), (108, 104)], fill=TINTA, width=3)                      # surco bajo la nariz
    d.line([(108, 104), (103, 108), (98, 110), (94, 111)], fill=TINTA, width=3)
    d.line([(108, 104), (113, 108), (118, 109), (121, 107)], fill=TINTA, width=3)
    d.line([(101, 113), (114, 113)], fill=PLIEGUE, width=2)
    return im

def lengua(forma, surco, brillo):
    """Capa con una lengua: relleno, sombra, brillo y contorno de 2 celdas."""
    m = Image.new('L', BASE.size)
    ImageDraw.Draw(m).polygon(forma, fill=255)
    borde = ImageChops.subtract(m.filter(ImageFilter.MaxFilter(5)), m)
    capa = Image.new('RGBA', BASE.size)
    capa.paste(TINTA, (0, 0), borde)
    capa.paste(ROSA, (0, 0), m)
    bajo = ImageChops.subtract(m, ImageChops.offset(m, -2, -3))           # sombra abajo a la derecha
    capa.paste(ROSA_OSC, (0, 0), bajo)
    d = ImageDraw.Draw(capa)
    d.line(surco, fill=ROSA_OSC, width=2)
    d.line(brillo, fill=ROSA_LUZ, width=2)
    return capa

def con_lengua(*args):
    im = boca_cerrada()
    im.alpha_composite(lengua(*args))
    return im

def pestaneo(im):
    im = im.copy()
    d = ImageDraw.Draw(im)
    pelo = (66, 64, 71, 255)
    d.ellipse([59, 64, 83, 87], fill=pelo)
    d.line([(61, 76), (66, 80), (73, 81), (78, 79), (81, 75)], fill=TINTA, width=3)
    d.polygon([(118, 66), (125, 68), (126, 80), (119, 82)], fill=pelo)
    d.line([(119, 74), (122, 76), (126, 75)], fill=TINTA, width=3)
    return im

CUADROS = {
    'cerrada': boca_cerrada(),
    'asoma': con_lengua([(103, 107), (114, 107), (114, 111), (111, 114), (106, 114), (103, 111)],
                        [(108, 109), (108, 112)], [(105, 108), (106, 108)]),
    'fuera': BASE,                                                           # la toma original
    'arriba': con_lengua([(102, 108), (115, 108), (117, 100), (116, 91), (112, 86), (106, 85), (102, 89), (102, 95), (103, 101)],
                         [(109, 106), (110, 95)], [(105, 92), (107, 88), (110, 88)]),
    'derecha': con_lengua([(103, 107), (111, 105), (119, 99), (125, 98), (128, 102), (126, 108), (119, 112), (109, 114), (103, 112)],
                          [(108, 110), (122, 103)], [(120, 101), (124, 100)]),
    'izquierda': con_lengua([(114, 108), (106, 105), (98, 100), (92, 99), (89, 104), (92, 109), (99, 113), (108, 115), (114, 112)],
                            [(109, 110), (95, 104)], [(92, 102), (96, 102)]),
    'jadeo': con_lengua([(102, 107), (115, 107), (117, 116), (116, 124), (112, 128), (106, 128), (102, 123), (101, 115)],
                        [(109, 109), (109, 122)], [(104, 112), (104, 120)]),
}
CUADROS['pestaneo'] = pestaneo(CUADROS['fuera'])

def main():
    an, al = BASE.size
    hoja = Image.new('RGBA', (an * len(CUADROS), al))
    for i, f in enumerate(CUADROS.values()):
        hoja.paste(f, (i * an, 0))
    buf = io.BytesIO()
    hoja.save(buf, 'PNG', optimize=True)
    nombres = ', '.join(f'{n}: {i}' for i, n in enumerate(CUADROS))
    bloque = ('// <portada> generado por herramientas/portada.py\n'
              f'const PW = {an}, PH = {al};\n'
              f'const POSE = {{ {nombres} }};\n'
              f"const PORTADA_SRC = 'data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}';\n"
              '// </portada>')
    ruta = RAIZ / 'index.html'
    ruta.write_text(re.sub(r'// <portada>.*?// </portada>', lambda m: bloque, ruta.read_text(), flags=re.S))

if __name__ == '__main__':
    main()
