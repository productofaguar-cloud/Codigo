/**
 * @OnlyCurrentDoc
 * (Esa línea limita el permiso a ESTA planilla; evita el aviso de "app bloqueada".)
 *
 * BRAVO · Ruleta de fiestas — receptor de datos para Google Sheets  (v4)
 *
 * ── SI YA TENÉS LA VERSIÓN ANTERIOR INSTALADA ──
 * 1. Extensiones > Apps Script: borrá todo el código y pegá este archivo completo. Guardá.
 * 2. Implementar > Administrar implementaciones > ícono del lápiz > Versión: "Nueva versión" > Implementar.
 *    (La URL /exec NO cambia: no hace falta tocar nada en la ruleta.)
 * 3. Tu planilla y tus filas actuales se conservan. El script agrega solo la columna nueva
 *    "Premio ganado el" y funciona aunque las columnas estén en otro orden.
 *
 * ── INSTALACIÓN DESDE CERO ──
 * 1. Creá una planilla nueva en Google Drive (ej: "Base de clientes - Ruleta").
 * 2. Extensiones > Apps Script. Pegá este archivo completo.
 * 3. Implementar > Nueva implementación > Tipo "Aplicación web":
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier persona
 * 4. Autorizá los permisos y copiá la URL que termina en /exec.
 * 5. Pegala en CONFIG.SCRIPT_URL dentro del código de la ruleta.
 */

const HOJA = 'Clientes';
// Columnas que usa el script. Se buscan por su título, así que el orden no importa
// y podés agregar columnas propias a la derecha sin romper nada.
const COLUMNAS = ['Fecha', 'Nombre', 'Apellido', 'Email', 'Premio', 'Cupón', 'Premio ganado el', 'Página', 'Dispositivo'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = obtenerHoja_();
    const col = columnas_(sheet);
    if (data.action === 'registro') return json_(registrar_(sheet, col, data));
    if (data.action === 'consulta') return json_(consultar_(sheet, col, data));
    if (data.action === 'premio') return json_(guardarPremio_(sheet, col, data));
    return json_({ ok: false, error: 'accion_invalida' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Para probar la URL desde el navegador
function doGet() {
  return json_({ ok: true, servicio: 'ruleta-bravo', version: 4 });
}

function registrar_(sheet, col, d) {
  const email = String(d.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'email_invalido' };

  const fila = buscarFila_(sheet, col, email);
  if (fila > 0) {
    // Ya participó: devolvemos su premio y cuándo lo ganó, para no dejarlo jugar dos veces
    // y para que la cuenta regresiva siga corriendo aunque entre desde otro dispositivo.
    const premio = sheet.getRange(fila, col['Premio']).getValue();
    const yaJugo = premio !== '' && premio !== 'Pendiente';
    if (!yaJugo) return { ok: true, yaParticipo: false };
    return {
      ok: true,
      yaParticipo: true,
      premio: premio,
      cupon: sheet.getRange(fila, col['Cupón']).getValue(),
      ganado: horaGanado_(sheet, col, fila),
      diag: diag_(sheet, col, fila)
    };
  }

  const nueva = new Array(sheet.getLastColumn()).fill('');
  nueva[col['Fecha'] - 1] = new Date();
  nueva[col['Nombre'] - 1] = limpiar_(d.nombre);
  nueva[col['Apellido'] - 1] = limpiar_(d.apellido);
  nueva[col['Email'] - 1] = email;
  nueva[col['Premio'] - 1] = 'Pendiente';
  nueva[col['Página'] - 1] = limpiar_(d.pagina);
  nueva[col['Dispositivo'] - 1] = limpiar_(d.dispositivo);
  sheet.appendRow(nueva);
  return { ok: true, yaParticipo: false };
}

// Sólo mira si ese email ya participó (no registra nada). Lo usa "¿Ya participaste? Ver mi cupón".
function consultar_(sheet, col, d) {
  const email = String(d.email || '').trim().toLowerCase();
  const fila = buscarFila_(sheet, col, email);
  if (fila < 0) return { ok: true, yaParticipo: false };
  const premio = sheet.getRange(fila, col['Premio']).getValue();
  if (premio === '' || premio === 'Pendiente') return { ok: true, yaParticipo: false };
  return { ok: true, yaParticipo: true, premio: premio, cupon: sheet.getRange(fila, col['Cupón']).getValue(), ganado: horaGanado_(sheet, col, fila), diag: diag_(sheet, col, fila) };
}

// Valor de celda -> milisegundos. Acepta fechas reales y textos como "16/12/2026 14:30:05" (aunque tengan
// espacios raros o un apóstrofe adelante). Devuelve null si no se entiende (o si es sólo una hora sin fecha).
function aMs_(v) {
  if (v instanceof Date) {
    const t = v.getTime();
    return (isNaN(t) || t < 946684800000) ? null : t;      // < año 2000 = celda con sólo hora
  }
  if (typeof v === 'number') return v > 1e11 ? v : null;
  if (typeof v === 'string' && v) {
    const s = v.replace(/\u00a0/g, ' ');
    let m = s.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  }
  return null;
}

// Hora desde la que corre el cupón: "Premio ganado el"; si está vacía, la hora de registro (columna Fecha).
// Así la cuenta regresiva SIEMPRE sale de lo que dice la planilla y nunca se reinicia.
function horaGanado_(sheet, col, fila) {
  return aMs_(sheet.getRange(fila, col['Premio ganado el']).getValue()) || aMs_(sheet.getRange(fila, col['Fecha']).getValue()) || null;
}

// Para diagnóstico: qué texto hay realmente en esas celdas.
function diag_(sheet, col, fila) {
  const a = sheet.getRange(fila, col['Premio ganado el']).getValue(), b = sheet.getRange(fila, col['Fecha']).getValue();
  return { ganadoCelda: String(a) + ' [' + typeof a + ']', fechaCelda: String(b) + ' [' + typeof b + ']' };
}

function guardarPremio_(sheet, col, d) {
  const email = String(d.email || '').trim().toLowerCase();
  const fila = buscarFila_(sheet, col, email);
  if (fila < 0) return { ok: false, error: 'no_registrado' };

  const celdaPremio = sheet.getRange(fila, col['Premio']);
  // Sólo se escribe una vez: evita que se pise el premio
  if (celdaPremio.getValue() !== 'Pendiente') {
    return { ok: true, sinCambios: true, ganado: horaGanado_(sheet, col, fila) };
  }
  // Si el navegador mandó la hora real del giro (reintento por mala señal), se respeta; si no, ahora.
  const hora = Number(d.ganado), tope = Date.now();
  const ahora = (hora > tope - 49 * 36e5 && hora <= tope) ? new Date(hora) : new Date();
  celdaPremio.setValue(limpiar_(d.premio));
  sheet.getRange(fila, col['Cupón']).setValue(limpiar_(d.cupon));
  sheet.getRange(fila, col['Premio ganado el']).setValue(ahora).setNumberFormat('dd/mm/yyyy hh:mm:ss');
  return { ok: true, ganado: ahora.getTime() };
}

function buscarFila_(sheet, col, email) {
  const ultima = sheet.getLastRow();
  if (ultima < 2) return -1;
  const emails = sheet.getRange(2, col['Email'], ultima - 1, 1).getValues();
  for (let i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).toLowerCase() === email) return i + 2;
  }
  return -1;
}

// Devuelve { 'Título': nºColumna } y agrega a la derecha las columnas que falten.
function columnas_(sheet) {
  let titulos = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0].map(String);
  COLUMNAS.forEach(function (c) {
    if (titulos.indexOf(c) < 0) {
      const n = titulos.length + 1;
      sheet.getRange(1, n).setValue(c).setFontWeight('bold').setBackground('#000000').setFontColor('#E9F46C');
      titulos.push(c);
    }
  });
  const map = {};
  titulos.forEach(function (t, i) { if (t && !(t in map)) map[t] = i + 1; });
  return map;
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
    sheet.getRange('G:G').setNumberFormat('dd/mm/yyyy hh:mm:ss');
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
