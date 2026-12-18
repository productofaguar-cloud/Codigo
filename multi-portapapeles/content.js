// Multi-Portapapeles - content script
(() => {
  if (window.__mpInit) return;
  window.__mpInit = true;

  let lastTarget = null;
  document.addEventListener('focusin', (e) => { lastTarget = e.target; }, true);
  document.addEventListener('pointerdown', (e) => { lastTarget = e.target; }, true);

  let stackLen = 0, intercept = false;
  const loadState = async () => {
    const o = await chrome.storage.local.get(['stack', 'interceptPaste']);
    stackLen = (o.stack || []).length;
    intercept = !!o.interceptPaste;
  };
  loadState();
  chrome.storage.onChanged.addListener(loadState);

  // Modo "Ctrl+V pega todo el apilado"
  document.addEventListener('keydown', (e) => {
    if (!intercept || !stackLen) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'v' && e.isTrusted) {
      e.preventDefault();
      e.stopImmediatePropagation();
      chrome.runtime.sendMessage({ type: 'paste-all-active' });
    }
  }, true);

  async function toFiles(items) {
    const files = [], texts = [];
    for (const it of items) {
      if (it.kind === 'text') { texts.push(it.text); continue; }
      const blob = await (await fetch(it.dataUrl)).blob();
      files.push(new File([blob], it.name, { type: it.mime || blob.type }));
    }
    return { files, texts };
  }

  function buildDT(files, texts) {
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    if (texts.length) dt.setData('text/plain', texts.join('\n'));
    return dt;
  }

  function isEditable(el) {
    return el && (el.isContentEditable || el.tagName === 'TEXTAREA' ||
      (el.tagName === 'INPUT' && !['file', 'checkbox', 'radio', 'button'].includes(el.type)));
  }

  async function pasteAll(items, method) {
    let target = lastTarget && lastTarget.isConnected ? lastTarget : document.activeElement;
    if (!target || target === document.documentElement) target = document.body;
    if (target.tagName === 'IFRAME' && window === top) return;       // lo maneja el iframe
    if (!lastTarget && window !== top) return;                        // iframes sin foco no hacen nada

    const { files, texts } = await toFiles(items);
    const dt = buildDT(files, texts);

    // 1) input de archivos
    if (target.tagName === 'INPUT' && target.type === 'file') {
      const d = new DataTransfer();
      (target.multiple ? files : files.slice(0, 1)).forEach((f) => d.items.add(f));
      target.files = d.files;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      target.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }

    if (method === 'drop') {
      for (const type of ['dragenter', 'dragover', 'drop']) {
        target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
      }
      return;
    }

    // 2) evento paste
    target.focus?.();
    const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt });
    const notHandled = target.dispatchEvent(ev);
    // Si la página no lo manejó y es texto en un campo editable, insertarlo
    if (notHandled && texts.length && isEditable(target)) {
      document.execCommand('insertText', false, texts.join('\n'));
    }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'paste-all') pasteAll(msg.items, msg.method);
  });
})();
