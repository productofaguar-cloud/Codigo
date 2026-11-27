import fs from 'node:fs/promises';

export async function loadEnv(file) {
  try {
    for (const line of (await fs.readFile(file, 'utf8')).split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
    }
  } catch { /* .env es opcional */ }
}

const bool = (v, d) => (v === undefined || v === '' ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));

export function config() {
  const e = process.env;
  return {
    demo: bool(e.DEMO, false),
    storeId: e.TN_STORE_ID,
    token: e.TN_ACCESS_TOKEN,
    userAgent: e.TN_USER_AGENT || 'Kiosco (contacto@ejemplo.com)',
    port: Number(e.PORT) || 3000,
    refreshMinutes: Number(e.REFRESH_MINUTES) || 5,
    hiddenCategoryIds: (e.HIDDEN_CATEGORY_IDS || '').split(',').map((s) => s.trim()).filter(Boolean).map(Number),
    hideDiscounted: bool(e.HIDE_DISCOUNTED_PRODUCTS, false),
    showListPrice: bool(e.SHOW_LIST_PRICE, true),
    hideOutOfStock: bool(e.HIDE_OUT_OF_STOCK, true),
    idleSeconds: Number(e.IDLE_SECONDS) || 90,
  };
}
