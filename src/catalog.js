import fs from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.tiendanube.com/v1';
const lang = (o) => (o && typeof o === 'object' ? o.es_AR || o.es || Object.values(o).find(Boolean) || '' : o || '');
const text = (html) => String(html || '').replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();

async function tn(cfg, pathname) {
  const res = await fetch(`${API}/${cfg.storeId}${pathname}`, {
    headers: { Authentication: `bearer ${cfg.token}`, 'User-Agent': cfg.userAgent },
  });
  if (!res.ok) throw new Error(`Tiendanube ${res.status} en ${pathname}`);
  return res;
}

async function fetchAll(cfg, base) {
  const out = [];
  for (let page = 1; ; page++) {
    const res = await tn(cfg, `${base}${base.includes('?') ? '&' : '?'}per_page=200&page=${page}`);
    const rows = await res.json();
    out.push(...rows);
    if (rows.length < 200) return out;
  }
}

// Normaliza un producto de la API de Tiendanube al formato del kiosco.
// IMPORTANTE: acá se decide qué datos promocionales NO llegan nunca al navegador.
function normalizeTN(p, cfg) {
  const attrs = (p.attributes || []).map(lang);
  const variants = (p.variants || []).map((v) => {
    const price = Number(v.price) || 0;
    const compare = Number(v.compare_at_price) || 0;
    const promo = Number(v.promotional_price) || 0;
    return {
      options: Object.fromEntries((v.values || []).map((val, i) => [attrs[i] || `Opción ${i + 1}`, lang(val)])),
      price: cfg.showListPrice ? Math.max(price, compare) : (promo && promo < price ? promo : price),
      stock: v.stock === null || v.stock === undefined ? Infinity : v.stock,
      discounted: (promo > 0 && promo < price) || compare > price,
    };
  });
  return {
    id: String(p.id), url: p.canonical_url || '', name: lang(p.name), description: text(lang(p.description)),
    images: (p.images || []).map((i) => i.src), categories: (p.categories || []).map((c) => c.id),
    categoryNames: Object.fromEntries((p.categories || []).map((c) => [c.id, { name: lang(c.name), parent: c.parent }])),
    variants,
  };
}

function normalizeDemo(p) {
  return { id: p.id, url: p.product_url || '', name: p.name, description: text(p.description), images: p.images || [], categories: p.categories,
    variants: p.variants.map((v) => ({ options: v.properties || {}, price: Number(v.price.amount),
      stock: v.stock ?? Infinity, discounted: false })) };
}

export function createCatalog(cfg, root) {
  let state = { categories: [], products: new Map(), updatedAt: null };

  async function load() {
    if (cfg.demo) {
      const d = JSON.parse(await fs.readFile(path.join(root, 'data', 'demo.json'), 'utf8'));
      return { cats: d.categories, products: d.products.map(normalizeDemo) };
    }
    if (!cfg.storeId || !cfg.token) throw new Error('Faltan TN_STORE_ID / TN_ACCESS_TOKEN (o usá DEMO=1)');
    const [cats, prods] = await Promise.all([
      fetchAll(cfg, '/categories'), fetchAll(cfg, '/products?published=true')]);
    return { cats: cats.map((c) => ({ id: c.id, name: lang(c.name), parent: c.parent || 0 })),
      products: prods.map((p) => normalizeTN(p, cfg)) };
  }

  async function refresh() {
    const { cats, products } = await load();
    const parentOf = new Map(cats.map((c) => [c.id, c.parent]));
    const hidden = new Set(cfg.hiddenCategoryIds);
    const underHidden = (id) => { for (let n = 0; id && n < 10; n++, id = parentOf.get(id)) if (hidden.has(id)) return true; return false; };

    const visible = products.filter((p) =>
      !p.categories.some(underHidden) &&
      !(cfg.hideDiscounted && p.variants.some((v) => v.discounted)) &&
      !(cfg.hideOutOfStock && !p.variants.some((v) => v.stock > 0)));

    // Solo categorías no ocultas que tengan al menos un producto visible (incluyendo descendientes).
    const count = new Map();
    for (const p of visible) for (const id of new Set(p.categories)) count.set(id, (count.get(id) || 0) + 1);
    const cleanCats = cats.filter((c) => !underHidden(c.id) && count.get(c.id)).map((c) => ({ ...c, count: count.get(c.id) }));
    state = { categories: cleanCats, products: new Map(visible.map((p) => [p.id, p])), updatedAt: new Date().toISOString() };
    console.log(`[${state.updatedAt}] catálogo: ${visible.length}/${products.length} productos visibles`);
  }

  const slim = (p) => ({ id: p.id, name: p.name, image: p.images[0] || null, categories: p.categories,
    price: Math.min(...p.variants.filter((v) => v.stock > 0).map((v) => v.price), Infinity) });

  return {
    refresh,
    summary: () => ({ updatedAt: state.updatedAt, idleSeconds: cfg.idleSeconds, categories: state.categories,
      products: [...state.products.values()].map(slim) }),
    detail: (id) => {
      const p = state.products.get(id);
      if (!p) return null;
      return { id: p.id, url: p.url, name: p.name, description: p.description.slice(0, 900), images: p.images,
        variants: p.variants.map((v) => ({ options: v.options, price: v.price, available: v.stock > 0 })) };
    },
  };
}
