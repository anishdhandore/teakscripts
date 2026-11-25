// Structured "Edit mode" UI built on the safe parse/serialize engine.
// Edits entries (title/subtitle/dates), bullets (inline + bold/italic, add/delete/reorder),
// and skills. Resumes whose structure we can't field-parse fall back to a raw-source editor.
import { parse, serialize, latexToHtml, htmlToLatex } from './resume-edit.js';

let host; // overlay root
let current = null; // { id, parsed, onSaved }

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function openEditor(id, onSaved) {
  let tex;
  try {
    const res = await fetch(`/api/source/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'cannot load source');
    tex = data.tex;
  } catch (err) {
    return alert('Could not open editor: ' + (err.message || err));
  }
  const parsed = parse(tex);
  current = { id, parsed, onSaved };
  render();
}

function close() {
  host?.remove();
  host = null;
  current = null;
}

function render() {
  const { parsed } = current;
  const entries = parsed.blocks.filter((b) => b.type === 'entry');
  const structured = parsed.ok && entries.length > 0;

  host = document.createElement('div');
  host.className = 'editor-overlay';
  host.innerHTML = `
    <div class="editor-panel">
      <header class="editor-head">
        <h2>Edit mode</h2>
        <div class="editor-actions">
          <button class="ed-ghost" id="ed-cancel">Cancel</button>
          <button class="ed-primary" id="ed-save">Save &amp; rebuild</button>
        </div>
      </header>
      <div class="editor-hint">${structured
        ? 'Edit text directly. Select text in a bullet, then <b>B</b>/<i>I</i>. Use + to add, × to delete, ↑↓ to reorder.'
        : 'This resume uses a structure not field-editable yet — here is the raw LaTeX source (saves &amp; recompiles).'}</div>
      <div class="editor-body" id="ed-body"></div>
    </div>`;
  document.body.appendChild(host);

  host.querySelector('#ed-cancel').onclick = close;
  host.querySelector('#ed-save').onclick = save;
  const body = host.querySelector('#ed-body');

  if (!structured) {
    const ta = document.createElement('textarea');
    ta.className = 'ed-rawsource';
    ta.value = serialize(parsed);
    ta.id = 'ed-raw';
    body.appendChild(ta);
    return;
  }

  for (const block of parsed.blocks) {
    if (block.type === 'section') {
      const h = document.createElement('div');
      h.className = 'ed-section';
      const inp = fieldInput(block.title, (v) => { block.title = v; block.dirty = true; });
      inp.classList.add('ed-section-input');
      h.appendChild(inp);
      body.appendChild(h);
    } else if (block.type === 'entry') {
      body.appendChild(entryCard(block));
    } else if (block.type === 'skill') {
      body.appendChild(skillRow(block));
    }
  }
}

function fieldInput(value, onInput) {
  const i = document.createElement('input');
  i.type = 'text';
  i.className = 'ed-input';
  i.value = value;
  i.oninput = () => onInput(i.value);
  return i;
}

function entryCard(block) {
  const card = document.createElement('div');
  card.className = 'ed-entry';
  const top = document.createElement('div');
  top.className = 'ed-entry-top';
  top.append(
    labeled('Title', fieldInput(block.title, (v) => { block.title = v; block.dirty = true; })),
    labeled('Role / subtitle', fieldInput(block.subtitle, (v) => { block.subtitle = v; block.dirty = true; })),
    labeled('Right (location)', fieldInput(block.meta, (v) => { block.meta = v; block.dirty = true; })),
    labeled('Dates', fieldInput(block.dates, (v) => { block.dates = v; block.dirty = true; })),
  );
  card.appendChild(top);

  if (block.bullets) {
    const list = document.createElement('div');
    list.className = 'ed-bullets';
    const rerender = () => { list.innerHTML = ''; block.bullets.forEach((t, idx) => list.appendChild(bulletRow(block, idx, rerender))); };
    rerender();
    card.appendChild(list);
    const add = document.createElement('button');
    add.className = 'ed-add';
    add.textContent = '+ add bullet';
    add.onclick = () => { block.bullets.push('New bullet'); block.dirty = true; rerender(); };
    card.appendChild(add);
  }
  return card;
}

function bulletRow(block, idx, rerender) {
  const row = document.createElement('div');
  row.className = 'ed-bullet';
  const ce = document.createElement('div');
  ce.className = 'ed-ce';
  ce.contentEditable = 'true';
  ce.innerHTML = latexToHtml(block.bullets[idx]);
  ce.dataset.idx = String(idx);
  ce.oninput = () => { block.bullets[idx] = htmlToLatex(ce.innerHTML); block.dirty = true; };

  const tools = document.createElement('div');
  tools.className = 'ed-bullet-tools';
  tools.append(
    iconBtn('B', 'Bold', () => { document.execCommand('bold'); block.bullets[idx] = htmlToLatex(ce.innerHTML); block.dirty = true; }, 'ed-b'),
    iconBtn('I', 'Italic', () => { document.execCommand('italic'); block.bullets[idx] = htmlToLatex(ce.innerHTML); block.dirty = true; }, 'ed-i'),
    iconBtn('↑', 'Move up', () => { if (idx > 0) { swap(block.bullets, idx, idx - 1); block.dirty = true; rerender(); } }),
    iconBtn('↓', 'Move down', () => { if (idx < block.bullets.length - 1) { swap(block.bullets, idx, idx + 1); block.dirty = true; rerender(); } }),
    iconBtn('×', 'Delete', () => { block.bullets.splice(idx, 1); block.dirty = true; rerender(); }, 'ed-del'),
  );
  row.append(ce, tools);
  return row;
}

function skillRow(block) {
  const row = document.createElement('div');
  row.className = 'ed-skill';
  row.append(
    labeled('Label', fieldInput(block.label, (v) => { block.label = v; block.dirty = true; })),
    labeled('Items', fieldInput(block.content, (v) => { block.content = v; block.dirty = true; })),
  );
  row.querySelector('.ed-field:last-child')?.classList.add('ed-grow');
  return row;
}

function labeled(label, control) {
  const wrap = document.createElement('label');
  wrap.className = 'ed-field';
  const span = document.createElement('span');
  span.className = 'ed-label';
  span.textContent = label;
  wrap.append(span, control);
  return wrap;
}

function iconBtn(text, title, onClick, cls = '') {
  const b = document.createElement('button');
  b.className = `ed-icon ${cls}`.trim();
  b.type = 'button';
  b.title = title;
  b.textContent = text;
  b.onmousedown = (e) => e.preventDefault(); // keep selection for B/I
  b.onclick = onClick;
  return b;
}

function swap(arr, a, b) { [arr[a], arr[b]] = [arr[b], arr[a]]; }

async function save() {
  const btn = host.querySelector('#ed-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  const raw = host.querySelector('#ed-raw');
  const tex = raw ? raw.value : serialize(current.parsed);
  try {
    const res = await fetch(`/api/source/${current.id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tex }),
    });
    const out = await res.json();
    if (!out.ok) { btn.disabled = false; btn.textContent = 'Save & rebuild'; return alert('Build failed:\n\n' + (out.log || out.error || '').slice(-600)); }
    current.onSaved?.();
    close();
  } catch (err) {
    btn.disabled = false; btn.textContent = 'Save & rebuild';
    alert('Save failed: ' + (err.message || err));
  }
}
