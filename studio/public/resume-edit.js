// Pure LaTeX parse/serialize for the resume structure used by our templates
// (\section, \entry{}{}{}{}, \begin{tight}\item…\end{tight}, \skill{}{}).
// Design: parsing splits the document body into ordered blocks, each keeping its EXACT
// original source. Serialization re-emits each block's original src unless it was edited,
// so anything you don't touch stays byte-identical — editing can't drift the rest of the file.
// No DOM here, so it's testable in Node.

// Read a balanced {...} group starting at `open` (index of the '{'). Returns {inner, end}
// where end is the index just past the closing '}'.
export function readGroup(s, open) {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { i++; continue; } // skip escaped char
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return { inner: s.slice(open + 1, i), end: i + 1 }; }
  }
  return null; // unbalanced
}

// Read N consecutive brace groups (allowing whitespace between), from index `pos`.
function readArgs(s, pos, count) {
  const args = [];
  let i = pos;
  for (let k = 0; k < count; k++) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s[i] !== '{') return null;
    const g = readGroup(s, i);
    if (!g) return null;
    args.push(g.inner);
    i = g.end;
  }
  return { args, end: i };
}

export function parse(tex) {
  const docStart = tex.indexOf('\\begin{document}');
  const docEnd = tex.lastIndexOf('\\end{document}');
  if (docStart === -1 || docEnd === -1 || docEnd < docStart) {
    return { ok: false, head: tex, blocks: [], tail: '' };
  }
  const headEnd = docStart + '\\begin{document}'.length;
  const head = tex.slice(0, headEnd);
  const body = tex.slice(headEnd, docEnd);
  const tail = tex.slice(docEnd);

  const blocks = [];
  let i = 0;
  let rawStart = 0;
  const pushRaw = (end) => { if (end > rawStart) blocks.push({ type: 'raw', src: body.slice(rawStart, end) }); };

  while (i < body.length) {
    if (body[i] !== '\\') { i++; continue; }
    const rest = body.slice(i);

    if (rest.startsWith('\\section')) {
      const g = readArgs(body, i + '\\section'.length, 1);
      if (g) { pushRaw(i); blocks.push({ type: 'section', title: g.args[0], src: body.slice(i, g.end) }); rawStart = g.end; i = g.end; continue; }
    }
    if (rest.startsWith('\\skill')) {
      const g = readArgs(body, i + '\\skill'.length, 2);
      if (g) { pushRaw(i); blocks.push({ type: 'skill', label: g.args[0], content: g.args[1], src: body.slice(i, g.end) }); rawStart = g.end; i = g.end; continue; }
    }
    if (rest.startsWith('\\entry')) {
      const g = readArgs(body, i + '\\entry'.length, 4);
      if (g) {
        // optional following \begin{tight}…\end{tight}
        let j = g.end;
        let gap = '';
        const m = body.slice(j).match(/^(\s*)\\begin\{tight\}/);
        let bullets = null, gapStr = '';
        let blockEnd = g.end;
        if (m) {
          gapStr = m[1];
          const listOpen = j + m[0].length;
          const endTok = body.indexOf('\\end{tight}', listOpen);
          if (endTok !== -1) {
            const innerList = body.slice(listOpen, endTok);
            bullets = splitItems(innerList);
            blockEnd = endTok + '\\end{tight}'.length;
          }
        }
        pushRaw(i);
        blocks.push({
          type: 'entry',
          title: g.args[0], meta: g.args[1], subtitle: g.args[2], dates: g.args[3],
          gap: gapStr, bullets, src: body.slice(i, blockEnd),
        });
        rawStart = blockEnd; i = blockEnd; continue;
      }
    }
    i++;
  }
  pushRaw(body.length);
  return { ok: true, head, blocks, tail };
}

function splitItems(inner) {
  // inner is the text between \begin{tight} and \end{tight}
  const parts = inner.split('\\item').map((p) => p.trim()).filter((p) => p.length > 0);
  return parts;
}

export function serialize(parsed) {
  const body = parsed.blocks.map((b) => (b.dirty ? regen(b) : b.src)).join('');
  return parsed.head + body + parsed.tail;
}

function regen(b) {
  if (b.type === 'section') return `\\section{${b.title}}`;
  if (b.type === 'skill') return `\\skill{${b.label}}{${b.content}}`;
  if (b.type === 'entry') {
    let s = `\\entry{${b.title}}{${b.meta}}{${b.subtitle}}{${b.dates}}`;
    if (b.bullets) {
      const items = b.bullets.map((t) => `  \\item ${t}`).join('\n');
      s += `${b.gap || '\n'}\\begin{tight}\n${items}\n\\end{tight}`;
    }
    return s;
  }
  return b.src;
}

// ---- inline LaTeX <-> plain/rich helpers (for bullet editing) ----
const UNESCAPE = [[/\\&/g, '&'], [/\\%/g, '%'], [/\\#/g, '#'], [/\\_/g, '_'], [/\\\$/g, '$'], [/---/g, '—'], [/--/g, '–'], [/~/g, ' ']];
const ESCAPE = [[/&/g, '\\&'], [/%/g, '\\%'], [/#/g, '\\#'], [/—/g, '---'], [/–/g, '--']];

// LaTeX bullet text -> HTML for a contenteditable (handles \textbf/\textit + escapes).
export function latexToHtml(tex) {
  let h = tex.replace(/\\textbf\{([^{}]*)\}/g, '<b>$1</b>').replace(/\\textit\{([^{}]*)\}/g, '<i>$1</i>');
  // escape HTML-significant chars that aren't our tags
  h = h.replace(/&(?!lt;|gt;|amp;)/g, '&amp;');
  for (const [re, to] of UNESCAPE) if (to !== '&') h = h.replace(re, to);
  return h;
}

// contenteditable HTML -> LaTeX bullet text.
export function htmlToLatex(html) {
  let t = html
    .replace(/<(b|strong)>(.*?)<\/\1>/gis, '\\textbf{$2}')
    .replace(/<(i|em)>(.*?)<\/\1>/gis, '\\textit{$2}')
    .replace(/<br\s*\/?>(?=)/gi, ' ')
    .replace(/<[^>]+>/g, ''); // strip any other tags
  t = t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
  for (const [re, to] of ESCAPE) t = t.replace(re, to);
  return t.replace(/\s+/g, ' ').trim();
}
