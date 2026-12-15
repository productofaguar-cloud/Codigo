/**
 * @OnlyCurrentDoc
 * (Esa línea limita el permiso a ESTA planilla; evita el aviso de "app bloqueada".)
 *
 * BRAVO · Ruleta de fiestas — receptor de datos para Google Sheets
 *
 * CÓMO INSTALAR (5 minutos):
 * 1. Creá una planilla nueva en Google Drive (ej: "Base de clientes - Ruleta").
 * 2. Menú: Extensiones > Apps Script. Borrá lo que haya y pegá este archivo completo.
 * 3. Implementar > Nueva implementación > Tipo: "Aplicación web".
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 4. Autorizá los permisos y copiá la URL que termina en /exec.
 * 5. Pegá esa URL en CONFIG.SCRIPT_URL dentro de ruleta-bravo.html.
 *
 * Si modificás este código, tenés que hacer "Administrar implementaciones > Editar > Nueva versión".
 */

const HOJA = 'Clientes';
const COLUMNAS = ['Fecha', 'Nombre', 'Apellido', 'Email', 'Acepta novedades', 'Premio', 'Cupón', 'Página', 'Dispositivo'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = obtenerHoja_();
    if (data.action === 'registro') return json_(registrar_(sheet, data));
    if (data.action === 'premio') return json_(guardarPremio_(sheet, data));
    return json_({ ok: false, error: 'accion_invalida' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Para probar la URL desde el navegador
function doGet() {
  return json_({ ok: true, servicio: 'ruleta-bravo' });
}

function registrar_(sheet, d) {
  const email = String(d.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'email_invalido' };

  const fila = buscarFila_(sheet, email);
  if (fila > 0) {
    // Ya participó: devolvemos su premio para no dejarlo jugar dos veces
    const premio = sheet.getRange(fila, 6).getValue();
    const cupon = sheet.getRange(fila, 7).getValue();
    const yaJugo = premio !== '' && premio !== 'Pendiente';
    return { ok: true, yaParticipo: yaJugo, premio: yaJugo ? premio : null, cupon: yaJugo ? cupon : null };
  }

  sheet.appendRow([
    new Date(),
    limpiar_(d.nombre),
    limpiar_(d.apellido),
    email,
    d.novedades === undefined ? '' : (d.novedades ? 'Sí' : 'No'),
    'Pendiente',
    '',
    limpiar_(d.pagina),
    limpiar_(d.dispositivo)
  ]);
  return { ok: true, yaParticipo: false };
}

function guardarPremio_(sheet, d) {
  const email = String(d.email || '').trim().toLowerCase();
  const fila = buscarFila_(sheet, email);
  if (fila < 0) return { ok: false, error: 'no_registrado' };
  // Sólo se escribe una vez: evita que se pise el premio
  if (sheet.getRange(fila, 6).getValue() !== 'Pendiente') return { ok: true, sinCambios: true };
  sheet.getRange(fila, 6, 1, 2).setValues([[limpiar_(d.premio), limpiar_(d.cupon)]]);
  return { ok: true };
}

function buscarFila_(sheet, email) {
  const ultima = sheet.getLastRow();
  if (ultima < 2) return -1;
  const emails = sheet.getRange(2, 4, ultima - 1, 1).getValues();
  for (let i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).toLowerCase() === email) return i + 2;
  }
  return -1;
}

function obtenerHoja_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(HOJA);
  if (!sheet) {
    sheet = ss.insertSheet(HOJA);
    sheet.appendRow(COLUMNAS);
    sheet.getRange(1, 1, 1, COLUMNAS.length).setFontWeight('bold').setBackground('#000000').setFontColor('#E9F46C');
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
  }
  return sheet;
}

// Evita que alguien escriba "=FORMULA()" en el nombre y se ejecute en la planilla
function limpiar_(v) {
  v = String(v == null ? '' : v).trim().slice(0, 120);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
