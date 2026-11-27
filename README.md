# Kiosco BRAVO Jeans

Catálogo táctil para el local físico. Lee los productos de Tiendanube por API, **se actualiza solo**
(cada `REFRESH_MINUTES` y cada vez que la pantalla vuelve al inicio por inactividad) y **no muestra promociones**.

## Qué se oculta
- Categorías promocionales (`HIDDEN_CATEGORY_IDS`, incluye subcategorías).
- Precios promocionales y tachados: se muestra el precio de lista (`SHOW_LIST_PRICE`).
- Opcional: productos con descuento vigente (`HIDE_DISCOUNTED_PRODUCTS`) y sin stock (`HIDE_OUT_OF_STOCK`).
- Cuotas, cupones, envío gratis y banners no existen en esta página.
El filtrado ocurre en el servidor: los datos promocionales nunca llegan al navegador.

## Probar sin credenciales
`npm run demo` → http://localhost:3000

## Uso real
1. Crear una app privada en el panel de Tiendanube (Partners) con permiso de lectura de productos y obtener `TN_STORE_ID` y `TN_ACCESS_TOKEN`.
2. `cp .env.example .env` y completar.
3. `npm start` en una PC/mini-PC del local (o hosting con Node 18+), y abrir `http://localhost:3000` en Chrome modo kiosco:
   `chrome --kiosk --app=http://localhost:3000`

## Extras
- **QR** en cada ficha de producto, que lleva a la página del producto en la tienda web.
- **Protector de pantalla**: tras `IDLE_SECONDS` sin uso vuelve al inicio, recarga el catálogo y rota fotos de productos; un toque lo cierra.

## Obtener las credenciales
1. En partners.tiendanube.com crear una app con permiso de lectura de productos (y categorías) y anotar App ID y Client Secret.
2. Abrir `https://www.tiendanube.com/apps/APP_ID/authorize`, aceptar, y copiar el `code` de la URL a la que redirige.
3. `node scripts/get-token.js APP_ID CLIENT_SECRET CODIGO` → imprime `TN_STORE_ID` y `TN_ACCESS_TOKEN` para el `.env`.
