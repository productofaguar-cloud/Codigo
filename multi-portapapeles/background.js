// Multi-Portapapeles - service worker
const KEY = 'stack';

async function getStack() {
  const o = await chrome.storage.local.get(KEY);
  return o[KEY] || [];
}
async function setStack(s) { await chrome.storage.local.set({ [KEY]: s }); updateBadge(s); }
function updateBadge(s) {
  chrome.action.setBadgeText({ text: s.length ? String(s.length) : '' });
  chrome.action.setBadgeBackgroundColor({ color: '#2563eb' });
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function blobToDataUrl(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

async function addItems(items) {
  const s = await getStack();
  for (const it of items) s.push({ id: uid(), ...it });
  await setStack(s);
}

async function addUrl(url, kind) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const ext = (blob.type.split('/')[1] || 'bin').split(/[+;]/)[0];
    const last = decodeURIComponent((new URL(url).pathname.split('/').pop() || '')).slice(0, 80);
    const name = last && last.includes('.') ? last : `${kind || 'archivo'}-${Date.now()}.${ext}`;
    await addItems([{ kind: 'file', name, mime: blob.type || 'application/octet-stream', dataUrl: await blobToDataUrl(blob) }]);
  } catch (e) {
    console.warn('No se pudo bajar', url, e);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'add-image', title: 'Agregar imagen al multi-portapapeles', contexts: ['image'] });
    chrome.contextMenus.create({ id: 'add-media', title: 'Agregar video/audio al multi-portapapeles', contexts: ['video', 'audio'] });
    chrome.contextMenus.create({ id: 'add-link', title: 'Agregar archivo del enlace al multi-portapapeles', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'add-text', title: 'Agregar texto seleccionado al multi-portapapeles', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'paste-all', title: 'Pegar todo el multi-portapapeles acá', contexts: ['editable'] });
  });
  updateBadge(await getStack());
});
chrome.runtime.onStartup.addListener(async () => updateBadge(await getStack()));

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  switch (info.menuItemId) {
    case 'add-image': return addUrl(info.srcUrl, 'imagen');
    case 'add-media': return addUrl(info.srcUrl, 'media');
    case 'add-link': return addUrl(info.linkUrl, 'archivo');
    case 'add-text': return addItems([{ kind: 'text', name: 'texto', mime: 'text/plain', text: info.selectionText }]);
    case 'paste-all': return pasteAll(tab.id);
  }
});

chrome.action.onClicked.addListener((tab) => chrome.sidePanel.open({ windowId: tab.windowId }));

async function pasteAll(tabId) {
  const stack = await getStack();
  if (!stack.length) return;
  const { clearAfter } = await chrome.storage.local.get('clearAfter');
  await chrome.tabs.sendMessage(tabId, { type: 'paste-all', items: stack, method: (await chrome.storage.local.get('method')).method || 'paste' });
  if (clearAfter) await setStack([]);
}

// ---- leer portapapeles real (offscreen) ----
async function readSystemClipboard() {
  const has = await chrome.offscreen.hasDocument?.();
  if (!has) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html', reasons: ['CLIPBOARD'], justification: 'Leer lo copiado para agregarlo al apilado'
    });
  }
  const r = await chrome.runtime.sendMessage({ type: 'offscreen-read' });
  return r?.items || [];
}

chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd === 'paste-all') return pasteAll(tab.id);
  if (cmd === 'add-clipboard') {
    const items = await readSystemClipboard();
    if (items.length) await addItems(items);
  }
});

chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg?.type === 'paste-all-active') {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(([t]) => t && pasteAll(t.id));
  }
  if (msg?.type === 'badge') getStack().then(updateBadge);
  if (msg?.type === 'get-stack') { getStack().then(sendResponse); return true; }
});
