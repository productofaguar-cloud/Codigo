# Ruleta de fiestas · BRAVO

Pop-up que aparece al entrar a la web: pide nombre, apellido y email, guarda los datos en Google Sheets y muestra una ruleta con 6 gajos (5 promos + "Suerte la próxima"). Al ganar muestra el cupón.

## Archivos
- `ruleta-bravo.html`: prototipo (con una página de fondo de demo). El snippet real va entre `INICIO SNIPPET` y `FIN SNIPPET`.
- `google-apps-script/Code.gs`: receptor que escribe en tu planilla de Drive.

## Probarlo
Abrir `ruleta-bravo.html` en el navegador. Sin `SCRIPT_URL` funciona en modo prueba (no guarda nada). Botón "Reiniciar demo" abajo a la izquierda.

## Conectar con Google Sheets
Los pasos están al principio de `Code.gs`. La URL `/exec` se pega en `CONFIG.SCRIPT_URL`.
Columnas: Fecha · Nombre · Apellido · Email · Acepta novedades · Premio · Cupón · Página · Dispositivo.
El mismo email no puede jugar dos veces.

## Cambiar premios y probabilidades
Array `PREMIOS` al inicio del script:
- `peso`: probabilidad de salir.
- `tamano`: espacio visual del gajo (independiente del peso).
- `cupon` / `vence`: código y texto que se muestra al ganar.

## Instalar en Tiendanube
Pegar el contenido entre los marcadores del snippet antes de `</body>` en el layout del tema (o en "Código personalizado" / HTML y scripts externos).

## Limitación a tener en cuenta
El sorteo se decide en el navegador. Para un prototipo está bien; si los cupones tienen valor real, conviene que el sorteo lo haga Apps Script (lo puedo agregar).
