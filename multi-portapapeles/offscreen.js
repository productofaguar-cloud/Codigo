function fileToDataUrl(f) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
}
chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg?.type !== 'offscreen-read') return;
  const el = document.getElementById('t');
  el.focus();
  const onPaste = async (e) => {
    e.preventDefault();
    const items = [];
    const files = [...(e.clipboardData?.files || [])];
    for (const f of files) items.push({ kind: 'file', name: f.name || `pegado-${Date.now()}`, mime: f.type, dataUrl: await fileToDataUrl(f) });
    if (!files.length) {
      const text = e.clipboardData?.getData('text/plain');
      if (text) items.push({ kind: 'text', name: 'texto', mime: 'text/plain', text });
    }
    document.removeEventListener('paste', onPaste, true);
    sendResponse({ items });
  };
  document.addEventListener('paste', onPaste, true);
  const ok = document.execCommand('paste');
  if (!ok) { document.removeEventListener('paste', onPaste, true); sendResponse({ items: [] }); }
  return true;
});
