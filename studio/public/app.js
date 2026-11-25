import * as pdfjs from '/vendor/pdf.min.mjs';
import { openEditor } from '/editor.js';

pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs';

const el = (id) => document.getElementById(id);
const els = {
  gallery: el('gallery'),
  live: el('live'),
  name: el('current-name'),
  meta: el('current-meta'),
  compareBtn: el('compare-btn'),
  rebuildBtn: el('rebuild-btn'),
  surface: el('surface'),
  wrapB: document.querySelector('.sheet-wrap[data-slot="b"]'),
  labelA: el('label-a'),
  labelB: el('label-b'),
  pickA: el('pick-a'),
  pickB: el('pick-b'),
  scrollA: el('scroll-a'),
  scrollB: el('scroll-b'),
  sheetA: el('sheet-a'),
  sheetB: el('sheet-b'),
  canvasA: el('canvas-a'),
  canvasB: el('canvas-b'),
  emptyA: el('empty-a'),
  pager: el('pager'),
  prev: el('prev'),
  next: el('next'),
  pageCount: el('page-count'),
  zoomIn: el('zoom-in'),
  zoomOut: el('zoom-out'),
  zoomReset: el('zoom-reset'),
  zoomPct: el('zoom-pct'),
  toast: el('toast'),
  addBtn: el('add-btn'),
  addMenu: el('add-menu'),
  fileInput: el('file-input'),
  dirInput: el('dir-input'),
  dropzone: el('dropzone'),
  downloadBtn: el('download-btn'),
  dlMenu: el('dl-menu'),
  dlName: el('dl-name'),
  textlayerA: el('textlayer-a'),
  linklayerA: el('linklayer-a'),
  commentsBtn: el('comments-btn'),
  commentsCount: el('comments-count'),
  commentsPanel: el('comments-panel'),
  commentsClose: el('comments-close'),
  commentsList: el('comments-list'),
  commentsClear: el('comments-clear'),
  fab: el('add-comment-fab'),
  composer: el('composer'),
  composerText: el('composer-text'),
  composerAnchor: el('composer-anchor'),
  composerSave: el('composer-save'),
  composerCancel: el('composer-cancel'),
};

// ---------------- favorites (persisted per browser) ----------------
const FAV_KEY = 'studio:favorites';
function loadFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; }
}
function saveFavs(favs) { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); }
function isFav(id) { return loadFavs().includes(id); }
function toggleFav(id) {
  const favs = loadFavs();
  const i = favs.indexOf(id);
  if (i >= 0) favs.splice(i, 1);
  else favs.unshift(id);
  saveFavs(favs);
}
// Favorites float to the top; otherwise keep the server order (stable sort).
function orderVersions(list) {
  const favs = loadFavs();
  return [...list].sort((a, b) => {
    const fa = favs.includes(a.id), fb = favs.includes(b.id);
    if (fa !== fb) return fa ? -1 : 1;
    return 0;
  });
}

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.2;

const state = {
  versions: [],
  activeId: null, // left sheet (and the single-view sheet)
  rightId: null, // right sheet in compare
  comparing: false,
  page: 1,
  pageTotal: 1,
  zoom: 1, // 1 = fit-to-screen
  comments: [],
  pendingAnchor: '',
  pendingRect: null,
};

const docCache = new Map();

// ---------------- helpers ----------------
function relTime(ms) {
  if (!ms) return 'not built';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'moments ago';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function versionById(id) {
  return state.versions.find((v) => v.id === id);
}
function pdfUrl(v) {
  return `/pdf/${v.id}?t=${v.mtime || Date.now()}`;
}
function getDoc(url) {
  if (!docCache.has(url)) {
    const p = pdfjs.getDocument(url).promise;
    p.catch(() => docCache.delete(url)); // don't cache a failure — allow retry
    docCache.set(url, p);
  }
  return docCache.get(url);
}
function boxFor(scrollEl) {
  const r = scrollEl.getBoundingClientRect();
  return { w: Math.max(100, r.width - 22), h: Math.max(140, r.height - 22) };
}

// Render a page to a canvas, fit to the box then multiplied by the zoom factor.
async function renderInto(doc, pageNum, canvas, box) {
  const page = await doc.getPage(pageNum);
  const base = page.getViewport({ scale: 1 });
  const fit = Math.min(box.w / base.width, box.h / base.height);
  const cssScale = fit * state.zoom;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const vp = page.getViewport({ scale: cssScale * dpr });

  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
  canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  return { page, cssScale };
}

// 6-element affine matrix multiply (a*b), avoids depending on pdfjs.Util.
function mul(a, b) {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

// Overlay invisible, selectable text spans on the active sheet so the user can highlight a phrase
// and comment on it. Positions/sizes mirror the canvas so selection highlights line up.
async function buildTextLayer(page, cssScale) {
  const layer = els.textlayerA;
  layer.innerHTML = '';
  const vp = page.getViewport({ scale: cssScale });
  layer.style.width = `${vp.width}px`;
  layer.style.height = `${vp.height}px`;

  const content = await page.getTextContent();
  const spans = [];
  for (const item of content.items) {
    if (!item.str) continue;
    const tx = mul(vp.transform, item.transform);
    const fontH = Math.hypot(tx[2], tx[3]);
    if (!fontH) continue;
    const span = document.createElement('span');
    span.textContent = item.str;
    span.style.left = `${tx[4]}px`;
    span.style.top = `${tx[5] - fontH}px`;
    span.style.fontSize = `${fontH}px`;
    span.style.fontFamily = 'sans-serif';
    layer.appendChild(span);
    spans.push({ span, target: item.width * cssScale });
  }
  // Stretch each span horizontally to match its glyph run so highlights align.
  for (const { span, target } of spans) {
    const w = span.offsetWidth;
    if (w > 0 && target > 0) {
      span.style.transformOrigin = 'left center';
      span.style.transform = `scaleX(${target / w})`;
    }
  }
}

// Overlay clickable <a> regions on the link annotations so links work in the preview.
async function buildLinkLayer(page, cssScale) {
  const layer = els.linklayerA;
  layer.innerHTML = '';
  const vp = page.getViewport({ scale: cssScale });
  layer.style.width = `${vp.width}px`;
  layer.style.height = `${vp.height}px`;

  const annots = await page.getAnnotations();
  for (const a of annots) {
    if (a.subtype !== 'Link' || !a.url) continue;
    const r = vp.convertToViewportRectangle(a.rect);
    const link = document.createElement('a');
    link.href = a.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = a.url;
    link.style.left = `${Math.min(r[0], r[2])}px`;
    link.style.top = `${Math.min(r[1], r[3])}px`;
    link.style.width = `${Math.abs(r[2] - r[0])}px`;
    link.style.height = `${Math.abs(r[3] - r[1])}px`;
    layer.appendChild(link);
  }
}

function replayFlip(node) {
  node.classList.remove('flip');
  void node.offsetWidth;
  node.classList.add('flip');
}

// Render one slot; returns { doc, page, cssScale } (or null when there's no PDF).
async function renderSlot(id, canvas, scrollEl, sheetEl, flip) {
  const v = versionById(id);
  if (!v || !v.hasPdf) {
    canvas.width = canvas.height = 0;
    return null;
  }
  const doc = await getDoc(pdfUrl(v));
  const pageNum = Math.min(state.page, doc.numPages);
  const { page, cssScale } = await renderInto(doc, pageNum, canvas, boxFor(scrollEl));
  if (flip) replayFlip(sheetEl);
  return { doc, page, cssScale };
}

// ---------------- main render ----------------
async function render(flip = false) {
  const active = versionById(state.activeId);
  if (!active) return;

  // Topbar reflects single view; in compare the per-sheet labels carry the names.
  if (state.comparing) {
    els.name.textContent = 'Compare';
    els.meta.textContent = '';
  } else {
    els.name.textContent = active.name;
    els.meta.textContent = active.canBuild
      ? active.hasPdf ? `set ${relTime(active.mtime)}` : 'no PDF yet'
      : 'uploaded · view-only';
  }
  els.rebuildBtn.disabled = !active.canBuild;
  els.rebuildBtn.title = active.canBuild ? 'Recompile this edition' : 'Uploaded PDF — nothing to compile';

  // Left / single sheet
  if (!active.hasPdf) {
    els.canvasA.width = els.canvasA.height = 0;
    els.emptyA.style.display = 'grid';
    els.emptyA.textContent = active.canBuild
      ? 'No page compiled yet — ask Claude to build this edition.'
      : 'No PDF found in this folder.';
  } else {
    els.emptyA.style.display = 'none';
  }
  const left = await renderSlot(state.activeId, els.canvasA, els.scrollA, els.sheetA, flip);

  // Selectable text layer (commenting) + clickable link layer (active/left sheet only).
  if (left && active.hasPdf) {
    await buildTextLayer(left.page, left.cssScale);
    await buildLinkLayer(left.page, left.cssScale);
  } else {
    els.textlayerA.innerHTML = '';
    els.linklayerA.innerHTML = '';
  }

  state.pageTotal = left ? left.doc.numPages : 1;
  if (state.page > state.pageTotal) state.page = 1;
  els.pager.hidden = state.pageTotal <= 1;
  els.pageCount.textContent = `${state.page} / ${state.pageTotal}`;
  els.prev.disabled = state.page <= 1;
  els.next.disabled = state.page >= state.pageTotal;

  if (state.comparing) await renderSlot(state.rightId, els.canvasB, els.scrollB, els.sheetB, flip);
}

// ---------------- gallery ----------------
async function renderGallery() {
  els.gallery.innerHTML = '';
  for (const v of orderVersions(state.versions)) {
    const fav = isFav(v.id);
    const item = document.createElement('div');
    item.className = 'edition';
    item.setAttribute('aria-current', String(v.id === state.activeId));
    item.innerHTML = `
      <span class="thumb ${v.hasPdf ? '' : 'pending'}" data-thumb="${v.id}"></span>
      <span class="ed-body">
        <span class="ed-name">${escapeHtml(v.name)}</span>
        <span class="ed-row">
          <span class="ed-meta">${v.hasPdf ? relTime(v.mtime) : 'not built'}</span>
        </span>
      </span>
      <button class="fav ${fav ? 'on' : ''}" title="${fav ? 'Unfavorite' : 'Favorite'}" aria-label="Favorite">${fav ? '★' : '☆'}</button>`;
    item.querySelector('.ed-body').onclick = () => selectEdition(v.id);
    item.querySelector('.thumb').onclick = () => selectEdition(v.id);
    item.querySelector('.fav').onclick = (e) => {
      e.stopPropagation();
      toggleFav(v.id);
      renderGallery();
    };
    els.gallery.appendChild(item);
    if (v.hasPdf) paintThumb(v, item.querySelector('.thumb'));
  }
}
async function paintThumb(v, host) {
  try {
    const doc = await getDoc(pdfUrl(v));
    const canvas = document.createElement('canvas');
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 120 / base.width });
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    host.innerHTML = '';
    host.appendChild(canvas);
  } catch {
    /* leave placeholder */
  }
}

// ---------------- compare pickers ----------------
function fillPick(select, selectedId) {
  select.innerHTML = '';
  for (const v of state.versions) {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = v.name;
    select.appendChild(opt);
  }
  select.value = selectedId;
}
function refreshPicks() {
  fillPick(els.pickA, state.activeId);
  if (!state.rightId || !versionById(state.rightId)) {
    const other = state.versions.find((v) => v.id !== state.activeId) || state.versions[0];
    state.rightId = other ? other.id : state.activeId;
  }
  fillPick(els.pickB, state.rightId);
}

function selectEdition(id) {
  if (id === state.activeId && !state.comparing) return;
  state.activeId = id;
  els.dlName.value = ''; // let the download name re-prefill from the new edition
  state.page = 1;
  hideFab();
  renderGallery();
  if (state.comparing) els.pickA.value = id;
  render(true);
  loadComments();
}

// ---------------- data ----------------
async function loadVersions() {
  let next;
  try {
    next = await (await fetch('/api/versions')).json();
  } catch (err) {
    toast('Could not reach the studio server', 'err', String(err));
    return;
  }
  for (const v of next) {
    const prev = versionById(v.id);
    if (prev && prev.mtime !== v.mtime) {
      for (const key of [...docCache.keys()]) {
        if (key.startsWith(`/pdf/${v.id}?`)) docCache.delete(key);
      }
    }
  }
  state.versions = next;
  if (!state.activeId && next.length) state.activeId = next[0].id;
  renderGallery();
  if (state.comparing) refreshPicks();
  await render();
  loadComments();
}

// ---------------- rename edition (header title) ----------------
els.name.title = 'Double-click to rename this edition';
els.name.ondblclick = startRename;

let renaming = false;
function startRename() {
  if (renaming || state.comparing) return;
  const active = versionById(state.activeId);
  if (!active) return;
  if (active.isPrimary) return toast('The primary resume can’t be renamed here', 'err');

  renaming = true;
  const input = document.createElement('input');
  input.className = 'name-edit';
  input.value = active.name;
  input.spellcheck = false;
  els.name.hidden = true;
  els.name.after(input);
  input.focus();
  input.select();

  const cleanup = () => { input.remove(); els.name.hidden = false; renaming = false; };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); input.onblur = null; cleanup(); }
  };
  input.onblur = async () => {
    input.onblur = null; // guard against re-entry
    const newName = input.value.trim();
    if (!newName || newName === active.name) return cleanup();
    try {
      const res = await fetch(`/api/rename/${active.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      });
      const out = await res.json();
      if (!res.ok || !out.ok) throw new Error(out.error || 'Rename failed');
      cleanup();
      state.activeId = null;      // old id no longer exists after the folder rename
      await loadVersions();       // refresh, then select the renamed edition by its new name
      const renamed = state.versions.find((x) => x.name === out.name);
      if (renamed) selectEdition(renamed.id);
      toast(`Renamed to ${out.name}`);
    } catch (err) {
      cleanup();
      toast(err.message || 'Rename failed', 'err');
    }
  };
}

// ---------------- controls ----------------
els.prev.onclick = () => { if (state.page > 1) { state.page--; render(true); } };
els.next.onclick = () => { if (state.page < state.pageTotal) { state.page++; render(true); } };

els.compareBtn.onclick = () => {
  state.comparing = !state.comparing;
  els.compareBtn.setAttribute('aria-pressed', String(state.comparing));
  els.wrapB.hidden = !state.comparing;
  els.labelA.hidden = !state.comparing;
  els.labelB.hidden = !state.comparing;
  if (state.comparing) refreshPicks();
  render();
};
els.pickA.onchange = (e) => { selectEdition(e.target.value); };
els.pickB.onchange = (e) => { state.rightId = e.target.value; render(true); };

els.rebuildBtn.onclick = async () => {
  if (!state.activeId) return;
  els.rebuildBtn.disabled = true;
  els.rebuildBtn.textContent = 'Setting…';
  try {
    const out = await (await fetch(`/api/build/${state.activeId}`, { method: 'POST' })).json();
    toast(out.ok ? 'Edition recompiled' : 'Compile failed', out.ok ? 'ok' : 'err', out.ok ? '' : out.log);
    if (out.ok) await loadVersions();
  } finally {
    els.rebuildBtn.disabled = false;
    els.rebuildBtn.textContent = 'Rebuild';
  }
};

// ---------------- download ----------------
function toggleDl(open) {
  const show = open ?? els.dlMenu.hidden;
  els.dlMenu.hidden = !show;
  els.downloadBtn.setAttribute('aria-expanded', String(show));
  // Prefill the file name with the active edition's name when opening (leave a typed name alone).
  if (show && !els.dlName.value.trim()) {
    els.dlName.value = versionById(state.activeId)?.name ?? '';
  }
}
els.downloadBtn.onclick = (e) => { e.stopPropagation(); toggleDl(); };
document.addEventListener('click', () => toggleDl(false));
els.dlMenu.onclick = (e) => {
  e.stopPropagation(); // keep the menu open while typing a name
  const fmt = e.target.closest('button')?.dataset.fmt;
  if (!fmt) return;    // clicks on the name field (or gaps) shouldn't trigger a download
  toggleDl(false);
  if (!state.activeId) return;
  const active = versionById(state.activeId);
  if (fmt === 'tex' && active && !active.canBuild) return toast('No LaTeX source — this edition is an uploaded PDF', 'err');
  if (fmt !== 'tex' && !active?.hasPdf) return toast('No PDF yet — build this edition first', 'err');
  // Word/text is extracted from the PDF; two-column layouts interleave. Warn (but not for single-column).
  if ((fmt === 'docx' || fmt === 'txt') && active && active.twoColumn !== false) {
    const ok = window.confirm(
      `Heads up: ${fmt.toUpperCase()} is extracted from the PDF, and this resume is two-column — ` +
      `the columns may interleave in the output.\n\nFor clean Word/text, use a single-column resume ` +
      `(e.g. DhandoreAnishResume).\n\nDownload anyway?`,
    );
    if (!ok) return;
  }
  if (fmt === 'docx' || fmt === 'txt') toast('Preparing ' + fmt.toUpperCase() + '…');
  const custom = els.dlName.value.trim();
  const qs = custom ? `?name=${encodeURIComponent(custom)}` : '';
  window.location.href = `/api/download/${state.activeId}/${fmt}${qs}`;
};
// Enter in the name field downloads the PDF (the common case).
els.dlName.onkeydown = (e) => {
  if (e.key === 'Enter') { e.preventDefault(); els.dlMenu.querySelector('[data-fmt="pdf"]').click(); }
};

// ---------------- zoom ----------------
function setZoom(z) {
  state.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));
  els.zoomPct.textContent = `${Math.round(state.zoom * 100)}%`;
  render();
}
els.zoomIn.onclick = () => setZoom(state.zoom + ZOOM_STEP);
els.zoomOut.onclick = () => setZoom(state.zoom - ZOOM_STEP);
els.zoomReset.onclick = () => setZoom(1);

// Trackpad pinch arrives as wheel + ctrlKey; also support Cmd/Ctrl + wheel.
let wheelQueued = false;
els.surface.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (wheelQueued) return;
    wheelQueued = true;
    const delta = e.deltaY < 0 ? ZOOM_STEP / 2 : -ZOOM_STEP / 2;
    requestAnimationFrame(() => { wheelQueued = false; setZoom(state.zoom + delta); });
  },
  { passive: false },
);

document.addEventListener('keydown', (e) => {
  if (['SELECT', 'TEXTAREA', 'INPUT'].includes(e.target.tagName) || e.target.isContentEditable) return;
  if (e.key === 'ArrowLeft') els.prev.click();
  else if (e.key === 'ArrowRight') els.next.click();
  else if (e.key === '+' || e.key === '=') setZoom(state.zoom + ZOOM_STEP);
  else if (e.key === '-' || e.key === '_') setZoom(state.zoom - ZOOM_STEP);
  else if (e.key === '0') setZoom(1);
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => render(), 140);
});

// ---------------- Upload ----------------
function toggleMenu(open) {
  const show = open ?? els.addMenu.hidden;
  els.addMenu.hidden = !show;
  els.addBtn.setAttribute('aria-expanded', String(show));
}
els.addBtn.onclick = (e) => { e.stopPropagation(); toggleMenu(); };
document.addEventListener('click', () => toggleMenu(false));
els.addMenu.onclick = (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (act === 'file') els.fileInput.click();
  if (act === 'folder') els.dirInput.click();
  toggleMenu(false);
};
els.fileInput.onchange = () => { uploadFiles([...els.fileInput.files]); els.fileInput.value = ''; };
els.dirInput.onchange = () => { uploadFiles([...els.dirInput.files]); els.dirInput.value = ''; };

let dragDepth = 0;
['dragenter', 'dragover'].forEach((ev) =>
  els.surface.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'dragenter') dragDepth++; els.dropzone.hidden = false; }),
);
els.surface.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; els.dropzone.hidden = true; } });
els.surface.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  els.dropzone.hidden = true;
  if (e.dataTransfer?.files?.length) uploadFiles([...e.dataTransfer.files]);
});

async function uploadFiles(files) {
  if (!files.length) return;
  const form = new FormData();
  for (const f of files) form.append(f.webkitRelativePath || f.name, f, f.name);
  toast('Uploading…');
  try {
    const out = await (await fetch('/api/upload', { method: 'POST', body: form })).json();
    if (!out.ok) return toast('Upload failed', 'err', out.error || '');
    toast(`Added “${out.folder}”${out.hasTex ? ' · compiling…' : ''}`, 'ok');
    await loadVersions();
    const added = state.versions.find((v) => v.name === out.folder || v.id.endsWith(out.folder));
    if (added) selectEdition(added.id);
  } catch (err) {
    toast('Upload failed', 'err', String(err));
  }
}

// ---------------- Comments (select text → comment) ----------------
els.textlayerA.addEventListener('mouseup', () => {
  const sel = window.getSelection();
  const text = sel && !sel.isCollapsed ? sel.toString().replace(/\s+/g, ' ').trim() : '';
  if (!text || !els.textlayerA.contains(sel.anchorNode)) return hideFab();
  state.pendingAnchor = text;
  state.pendingRect = sel.getRangeAt(0).getBoundingClientRect();
  showFab(state.pendingRect);
});

function showFab(rect) {
  els.fab.style.left = `${rect.left + rect.width / 2}px`;
  els.fab.style.top = `${rect.bottom + 8}px`;
  els.fab.hidden = false;
}
function hideFab() { els.fab.hidden = true; }

els.fab.onmousedown = (e) => e.preventDefault(); // keep the selection alive
els.fab.onclick = () => {
  hideFab();
  const r = state.pendingRect;
  const top = Math.min(r.bottom + 8, window.innerHeight - 160);
  els.composer.style.left = `${Math.min(Math.max(12, r.left), window.innerWidth - 312)}px`;
  els.composer.style.top = `${top}px`;
  els.composerAnchor.textContent = `“${state.pendingAnchor}”`;
  els.composer.hidden = false;
  els.composerText.value = '';
  els.composerText.focus();
};

els.composerCancel.onclick = hideComposer;
function hideComposer() { els.composer.hidden = true; }
document.addEventListener('mousedown', (e) => {
  if (!els.composer.hidden && !els.composer.contains(e.target) && e.target !== els.fab) hideComposer();
});

els.composerSave.onclick = saveComment;
els.composerText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveComment();
  if (e.key === 'Escape') hideComposer();
});

async function saveComment() {
  const body = els.composerText.value.trim();
  if (!body || !state.activeId) return;
  try {
    const res = await fetch(`/api/comments/${state.activeId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ anchorText: state.pendingAnchor || '', body, page: state.page }),
    });
    if (!res.ok) throw new Error((await res.json()).error || 'failed');
    hideComposer();
    window.getSelection()?.removeAllRanges();
    await loadComments();
    if (els.commentsPanel.hidden) toggleComments(true);
    toast('Comment added', 'ok');
  } catch (err) {
    toast('Could not add comment', 'err', String(err.message || err));
  }
}

async function loadComments() {
  if (!state.activeId) return;
  try {
    state.comments = await (await fetch(`/api/comments/${state.activeId}`)).json();
  } catch {
    state.comments = [];
  }
  renderComments();
}

function renderComments() {
  const n = state.comments.length;
  els.commentsCount.textContent = String(n);
  els.commentsCount.hidden = n === 0;
  if (!n) {
    els.commentsList.innerHTML = '<div class="cp-empty">No comments yet.<br>Select text on the resume to add one.</div>';
    return;
  }
  els.commentsList.innerHTML = '';
  for (const c of state.comments) {
    const item = document.createElement('div');
    item.className = 'cp-item';
    item.innerHTML = `
      ${c.anchorText ? `<div class="cp-anchor">“${escapeHtml(c.anchorText)}”</div>` : ''}
      <div class="cp-body">${escapeHtml(c.body)}</div>
      <button class="cp-del" title="Delete" aria-label="Delete comment">×</button>`;
    item.querySelector('.cp-del').onclick = () => delComment(c.id);
    els.commentsList.appendChild(item);
  }
}

async function delComment(id) {
  try {
    const res = await fetch(`/api/comments/${state.activeId}/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`server ${res.status}`);
  } catch (err) {
    return toast('Could not delete comment', 'err', String(err.message || err));
  }
  await loadComments();
}

function toggleComments(open) {
  const show = open ?? els.commentsPanel.hidden;
  els.commentsPanel.hidden = !show;
  els.commentsBtn.setAttribute('aria-pressed', String(show));
}
el('edit-btn').onclick = () => {
  const v = versionById(state.activeId);
  if (!v) return;
  if (!v.canBuild) return toast('This edition is an uploaded PDF — nothing to edit', 'err');
  openEditor(state.activeId, () => loadVersions());
};

els.commentsBtn.onclick = () => toggleComments();
els.commentsClose.onclick = () => toggleComments(false);
els.commentsClear.onclick = async () => {
  if (!state.comments.length) return;
  if (!confirm('Clear all comments on this resume?')) return;
  try {
    const res = await fetch(`/api/comments/${state.activeId}/clear`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    if (!res.ok) throw new Error(`server ${res.status}`);
  } catch (err) {
    return toast('Could not clear comments', 'err', String(err.message || err));
  }
  await loadComments();
};

// ---------------- Live reload ----------------
function connect() {
  const es = new EventSource('/events');
  es.onopen = () => setLive('on', 'live');
  es.onerror = () => setLive('', 'reconnecting');
  es.onmessage = async (e) => {
    const evt = JSON.parse(e.data);
    if (evt.type === 'building') return setLive('building', 'compiling');
    if (evt.type === 'error') { setLive('on', 'live'); return toast('Compile failed', 'err', evt.log); }
    if (evt.type === 'rebuilt' || evt.type === 'pdf') {
      setLive('on', 'live');
      await loadVersions(); // already re-renders + reloads comments
      if (evt.type === 'rebuilt') toast('Edition updated', 'ok');
    }
  };
}
function setLive(cls, label) {
  els.live.className = `live ${cls}`.trim();
  els.live.innerHTML = `<i class="live-dot"></i> ${label}`;
}

// ---------------- Toast ----------------
let toastTimer;
function toast(msg, kind = '', log = '') {
  clearTimeout(toastTimer);
  els.toast.className = `toast show ${kind}`;
  els.toast.hidden = false;
  els.toast.innerHTML = escapeHtml(msg) + (log ? `<pre>${escapeHtml(log)}</pre>` : '');
  toastTimer = setTimeout(() => {
    els.toast.className = 'toast';
    setTimeout(() => (els.toast.hidden = true), 320);
  }, log ? 9000 : 2600);
}

// ---------------- boot ----------------
loadVersions();
connect();
setInterval(renderGallery, 60000);
