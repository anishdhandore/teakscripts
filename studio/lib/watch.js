import chokidar from 'chokidar';
import path from 'node:path';

const WRITE_FINISH = { stabilityThreshold: 350, pollInterval: 100 };
const IGNORE_RE = /(^|[/\\])(\.[^/\\]+|node_modules|studio)([/\\]|$)/;

// Watch every .tex/.pdf across the whole project (minus build/tooling dirs). Any resume folder
// the user adds is picked up automatically: .tex saves auto-recompile, .pdf changes reload.
export function startWatcher({ root, build, onRebuilt, onPdfChanged }) {
  const building = new Set();
  const rebuild = async (texPath) => {
    if (building.has(texPath)) return;
    building.add(texPath);
    onRebuilt({ texPath, phase: 'start' });
    const result = await build({ root, texPath });
    building.delete(texPath);
    onRebuilt({ texPath, phase: 'done', ...result });
  };

  const opts = {
    ignoreInitial: true,
    ignored: IGNORE_RE,
    awaitWriteFinish: WRITE_FINISH,
    depth: 4,
  };

  const texWatcher = chokidar
    .watch(path.join(root, '**', '*.tex'), opts)
    .on('add', rebuild)
    .on('change', rebuild);

  const pdfWatcher = chokidar
    .watch(path.join(root, '**', '*.pdf'), opts)
    .on('add', onPdfChanged)
    .on('change', onPdfChanged);

  return () => {
    texWatcher.close();
    pdfWatcher.close();
  };
}
