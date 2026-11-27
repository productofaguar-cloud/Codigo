// Uso: node scripts/get-token.js APP_ID CLIENT_SECRET CODIGO
// Canjea el código de autorización de Tiendanube por el access token de tu tienda.
const [, , clientId, clientSecret, code] = process.argv;
if (!clientId || !clientSecret || !code) {
  console.error('Uso: node scripts/get-token.js APP_ID CLIENT_SECRET CODIGO');
  process.exit(1);
}
const res = await fetch('https://www.tiendanube.com/apps/authorize/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, grant_type: 'authorization_code', code }),
});
const data = await res.json().catch(() => ({}));
if (!res.ok || !data.access_token) {
  console.error('Error', res.status, JSON.stringify(data), '\n(El código vence en pocos minutos: repetí el paso 2 si hace falta.)');
  process.exit(1);
}
console.log(`TN_STORE_ID=${data.user_id}\nTN_ACCESS_TOKEN=${data.access_token}`);
console.error('\nPegá estas dos líneas en tu archivo .env (no las compartas ni las subas a GitHub).');
