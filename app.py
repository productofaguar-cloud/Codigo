"""Bajador de audio de YouTube: app web local (solo accesible desde esta computadora)."""

import json
import shutil
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlsplit

import deno
import imageio_ffmpeg
import yt_dlp

PUERTO = 8765
PAGINA = Path(__file__).with_name("index.html")
DOMINIOS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"}
HOSTS_LOCALES = {f"127.0.0.1:{PUERTO}", f"localhost:{PUERTO}"}
TIPOS = {"mp3": "audio/mpeg", "m4a": "audio/mp4"}


def es_link_de_youtube(url):
    partes = urlsplit(url)
    return partes.scheme in ("http", "https") and partes.hostname in DOMINIOS


def bajar_audio(url, formato, carpeta):
    """Descarga el audio de un video en `carpeta` y devuelve la ruta del archivo."""
    conversion = {"key": "FFmpegExtractAudio", "preferredcodec": formato}
    if formato == "mp3":
        conversion["preferredquality"] = "192"
    opciones = {
        "format": "bestaudio[ext=m4a]/bestaudio/best" if formato == "m4a" else "bestaudio/best",
        "outtmpl": str(Path(carpeta) / "%(title).150B.%(ext)s"),
        "noplaylist": True,
        "quiet": True,
        "noprogress": True,
        "ffmpeg_location": imageio_ffmpeg.get_ffmpeg_exe(),
        "js_runtimes": {"deno": {"path": deno.find_deno_bin()}},
        "postprocessors": [conversion],
    }
    with yt_dlp.YoutubeDL(opciones) as ydl:
        ydl.extract_info(url, download=True)
    archivos = list(Path(carpeta).glob(f"*.{formato}"))
    if not archivos:
        raise RuntimeError("No se pudo generar el archivo de audio. ¿El link es de un solo video?")
    return archivos[0]


class Manejador(BaseHTTPRequestHandler):
    def responder(self, codigo, tipo, cuerpo):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def error_json(self, codigo, mensaje):
        cuerpo = json.dumps({"error": mensaje}).encode()
        self.responder(codigo, "application/json", cuerpo)

    def do_GET(self):
        if self.headers.get("Host") not in HOSTS_LOCALES or self.path != "/":
            return self.error_json(404, "No encontrado")
        self.responder(200, "text/html; charset=utf-8", PAGINA.read_bytes())

    def do_POST(self):
        # Exigir Host local y JSON evita que otra página web use este servidor.
        if (
            self.headers.get("Host") not in HOSTS_LOCALES
            or self.headers.get("Content-Type") != "application/json"
            or self.path != "/descargar"
        ):
            return self.error_json(403, "Pedido no permitido")
        try:
            datos = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            url, formato = str(datos["url"]).strip(), datos["formato"]
            valido = formato in TIPOS and es_link_de_youtube(url)
        except (ValueError, KeyError, TypeError):
            valido = False
        if not valido:
            return self.error_json(400, "Pegá un link válido de YouTube.")

        carpeta = tempfile.mkdtemp()
        try:
            try:
                archivo = bajar_audio(url, formato, carpeta)
            except Exception as error:
                return self.error_json(500, str(error))
            self.send_response(200)
            self.send_header("Content-Type", TIPOS[formato])
            self.send_header("Content-Length", str(archivo.stat().st_size))
            self.send_header("X-Nombre", quote(archivo.name))
            self.end_headers()
            with archivo.open("rb") as origen:
                shutil.copyfileobj(origen, self.wfile)
        finally:
            shutil.rmtree(carpeta, ignore_errors=True)


def main():
    servidor = ThreadingHTTPServer(("127.0.0.1", PUERTO), Manejador)
    direccion = f"http://127.0.0.1:{PUERTO}"
    print(f"Abierto en {direccion}  (cerrá esta ventana para salir)")
    threading.Timer(0.5, webbrowser.open, [direccion]).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
