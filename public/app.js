const $ = (s) => document.querySelector(s);
const view = $('#view'), crumbs = $('#crumbs'), modal = $('#modal'), search = $('#search');
const money = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === 'class' ? (e.className = v) : k.startsWith('on') ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kids.flat().filter((x) => x != null)); return e; };

let data = { categories: [], products: [] }, idleMs = 90000, idleTimer;
let path = [];          // ids de categoría navegadas
let query = '';

async function load() {
  const d = await (await fetch('/api/catalog', { cache: 'no-store' })).json();
  data = d; idleMs = d.idleSeconds * 1000; render();
}

const kids = (id) => data.categories.filter((c) => c.parent === id);
const inCat = (p, id) => { const stack = [id]; while (stack.length) { const c = stack.pop(); if (p.categories.includes(c)) return true; stack.push(...kids(c).map((k) => k.id)); } return false; };
const catById = (id) => data.categories.find((c) => c.id === id);

function productTile(p) {
  return el('button', { class: 'tile', onclick: () => openProduct(p.id) },
    p.image ? el('img', { src: p.image, loading: 'lazy', alt: p.name }) : el('div', { class: 'ph' }),
    el('div', { class: 't' }, el('div', { class: 'n' }, p.name), el('div', { class: 'p' }, money(p.price))));
}

function render() {
  view.replaceChildren(); crumbs.replaceChildren();
  const roots = kids(0), base = roots.length === 1 ? roots[0].id : 0;   // si hay una sola raíz ("PRODUCTOS"), se entra directo
  const current = path.at(-1) ?? base, deep = path.length > 0;
  if (query) {
    const q = query.toLowerCase(), hits = data.products.filter((p) => p.name.toLowerCase().includes(q));
    return view.append(hits.length ? el('div', { class: 'grid' }, hits.slice(0, 120).map(productTile)) : el('div', { class: 'empty' }, 'No encontramos productos con ese nombre'));
  }
  if (path.length) crumbs.append(el('button', { class: 'chip', onclick: () => { path = []; render(); } }, '‹ Inicio'),
    ...path.map((id, i) => el('button', { class: 'chip' + (i === path.length - 1 ? ' on' : ''), onclick: () => { path = path.slice(0, i + 1); render(); } }, catById(id)?.name)));
  const subs = kids(current);
  const prods = deep ? data.products.filter((p) => inCat(p, current)) : [];
  if (subs.length) view.append(el('div', { class: 'grid' }, subs.map((c) =>
    el('button', { class: 'tile cat', onclick: () => { path = [...path, c.id]; render(); scrollTo(0, 0); } }, c.name, el('small', {}, `${c.count} productos`)))));
  if (deep && prods.length && !subs.length) view.append(el('div', { class: 'grid' }, prods.map(productTile)));
  if (deep && prods.length && subs.length) view.append(el('h3', {}, 'Todos'), el('div', { class: 'grid' }, prods.map(productTile)));
  if (!subs.length && !prods.length) view.append(el('div', { class: 'empty' }, 'No hay productos en esta sección'));
}

async function openProduct(id) {
  const p = await (await fetch('/api/products/' + id)).json();
  const names = [...new Set(p.variants.flatMap((v) => Object.keys(v.options)))];
  const sel = {};
  const main = p.images.length ? el('img', { class: 'main', src: p.images[0], alt: p.name }) : el('div', { class: 'ph' });
  const thumbs = el('div', { class: 'thumbs' }, p.images.map((src, i) => el('img', { src, class: i ? '' : 'on', onclick: (e) => { main.src = src; thumbs.querySelectorAll('img').forEach((t) => t.classList.remove('on')); e.target.classList.add('on'); } })));
  const price = el('div', { class: 'price' });
  const opts = el('div', {});
  const draw = () => {
    const matching = p.variants.filter((v) => Object.entries(sel).every(([k, val]) => v.options[k] === val));
    const prices = matching.map((v) => v.price);
    price.textContent = prices.length ? (Math.min(...prices) === Math.max(...prices) ? money(prices[0]) : `Desde ${money(Math.min(...prices))}`) : '';
    opts.replaceChildren(...names.map((n) => el('div', { class: 'opt' }, el('b', {}, n),
      [...new Set(p.variants.map((v) => v.options[n]))].map((val) => {
        const ok = p.variants.some((v) => v.available && v.options[n] === val && Object.entries(sel).every(([k, x]) => k === n || v.options[k] === x));
        return el('span', { class: 'pill' + (ok ? '' : ' no') + (sel[n] === val ? ' on' : ''), onclick: () => { sel[n] === val ? delete sel[n] : (sel[n] = val); draw(); } }, val);
      }))));
  };
  draw();
  modal.replaceChildren(el('div', { class: 'sheet' },
    el('button', { class: 'x', onclick: () => (modal.hidden = true) }, '✕'),
    el('div', { class: 'gal' }, main, p.images.length > 1 ? thumbs : null),
    el('div', {}, el('h2', {}, p.name), price, opts, el('div', { class: 'desc' }, p.description), qrBlock(p.url))));
  modal.hidden = false;
}
function qrBlock(url) {
  if (!url || typeof qrcode === 'undefined') return null;
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const box = el('div', { class: 'qr' }); box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  box.append(el('span', {}, 'Escaneá para ver este producto en la web'));
  return box;
}

// Protector de pantalla: fotos de productos en rotación. Un toque lo cierra.
const saver = $('#saver'); let saverTimer;
function startSaver() {
  const pics = data.products.filter((p) => p.image).sort(() => Math.random() - 0.5).slice(0, 30);
  saver.replaceChildren(...pics.map((p) => el('img', { src: p.image, alt: '' })),
    pics.length ? null : el('div', { class: 'brand' }, 'BRAVO ', el('span', {}, 'JEANS')),
    el('div', { class: 'msg' }, 'Tocá la pantalla para explorar'));
  saver.hidden = false;
  const imgs = [...saver.querySelectorAll('img')]; let i = 0;
  const next = () => { imgs.forEach((m) => m.classList.remove('on')); imgs[i++ % imgs.length]?.classList.add('on'); };
  next(); saverTimer = setInterval(next, 4000);
}
function stopSaver() { if (!saver.hidden) { saver.hidden = true; clearInterval(saverTimer); } }
saver.addEventListener('pointerdown', (e) => { e.stopPropagation(); stopSaver(); bump(); });

modal.onclick = (e) => { if (e.target === modal) modal.hidden = true; };
$('#home').onclick = () => { path = []; query = ''; search.value = ''; modal.hidden = true; render(); scrollTo(0, 0); };
search.oninput = () => { query = search.value.trim(); render(); };

// Vuelve al inicio si nadie toca la pantalla; refresca el catálogo en cada vuelta.
const bump = () => { clearTimeout(idleTimer); idleTimer = setTimeout(async () => { $('#home').click(); await load().catch(() => {}); startSaver(); }, idleMs); };
['pointerdown', 'keydown', 'scroll'].forEach((ev) => addEventListener(ev, bump, { passive: true }));
setInterval(() => load().catch(() => {}), 5 * 60_000);
load().then(bump);
