const $ = (id) => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
let stack = [];

const fileToDataUrl = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
const save = async () => { await chrome.storage.local.set({ stack }); chrome.runtime.sendMessage({ type: 'badge' }); render(); };

async function addFiles(files) {
  for (const f of files) stack.push({ id: uid(), kind: 'file', name: f.name || `pegado-${Date.now()}`, mime: f.type, dataUrl: await fileToDataUrl(f) });
  await save();
}

function render() {
  $('n').textContent = stack.length;
  $('empty').style.display = stack.length ? 'none' : '';
  const ul = $('list'); ul.innerHTML = '';
  for (const it of stack) {
    const li = document.createElement('li');
    const th = it.kind === 'file' && it.mime.startsWith('image/') ? Object.assign(document.createElement('img'), { src: it.dataUrl })
      : Object.assign(document.createElement('div'), { className: 'ico', textContent: it.kind === 'text' ? '📝' : '📄' });
    const nm = document.createElement('div'); nm.className = 'nm';
    nm.textContent = it.kind === 'text' ? it.text.slice(0, 60) : it.name;
    const sm = document.createElement('small');
    sm.textContent = it.kind === 'text' ? 'Texto' : it.mime || 'archivo';
    nm.appendChild(sm);
    const x = document.createElement('button'); x.textContent = '✕'; x.title = 'Quitar';
    x.onclick = () => { stack = stack.filter((s) => s.id !== it.id); save(); };
    li.append(th, nm, x); ul.appendChild(li);
  }
}

$('pasteAll').onclick = () => chrome.runtime.sendMessage({ type: 'paste-all-active' });
$('clear').onclick = () => { stack = []; save(); };
$('addFiles').onclick = () => $('fileInput').click();
$('fileInput').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
$('addClip').onclick = async () => {
  try {
    for (const ci of await navigator.clipboard.read()) {
      for (const type of ci.types) {
        const blob = await ci.getType(type);
        if (type.startsWith('image/')) await addFiles([new File([blob], `imagen-${Date.now()}.${type.split('/')[1]}`, { type })]);
        else if (type === 'text/plain') stack.push({ id: uid(), kind: 'text', name: 'texto', mime: type, text: await blob.text() });
      }
    }
    await save();
  } catch (e) { alert('No pude leer el portapapeles. Probá hacer clic en el recuadro y apretar Ctrl+V.'); }
};
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
document.addEventListener('paste', async (e) => {
  e.preventDefault();
  const files = [...(e.clipboardData.files || [])];
  if (files.length) return addFiles(files);
  const t = e.clipboardData.getData('text/plain');
  if (t) { stack.push({ id: uid(), kind: 'text', name: 'texto', mime: 'text/plain', text: t }); save(); }
});

for (const [id, key] of [['method', 'method'], ['clearAfter', 'clearAfter'], ['intercept', 'interceptPaste']]) {
  const el = $(id);
  el.onchange = () => chrome.storage.local.set({ [key]: el.type === 'checkbox' ? el.checked : el.value });
}
(async () => {
  const o = await chrome.storage.local.get(['stack', 'method', 'clearAfter', 'interceptPaste']);
  stack = o.stack || [];
  $('method').value = o.method || 'paste'; $('clearAfter').checked = !!o.clearAfter; $('intercept').checked = !!o.interceptPaste;
  render();
})();
chrome.storage.onChanged.addListener((c) => { if (c.stack) { stack = c.stack.newValue || []; render(); } });
