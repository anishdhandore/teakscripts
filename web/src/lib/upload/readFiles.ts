import { unzipSync } from 'fflate';
import { groupPicks, MAX_TOTAL_BYTES, type IncomingFile } from './classify';

/**
 * Turns what the user picked or dropped into uploads (each a list of files with relative paths):
 * single files, a chosen folder, a dropped folder, or a .zip (unpacked in the browser).
 * Picking several PDFs or .zips at once gives one upload each; see `groupPicks`.
 */

async function fromFile(file: File, path: string): Promise<IncomingFile[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!file.name.toLowerCase().endsWith('.zip')) return [{ path, bytes }];
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, { filter: (f) => f.originalSize <= MAX_TOTAL_BYTES });
  } catch {
    throw new Error(`“${file.name}” isn't a valid .zip file.`);
  }
  return Object.entries(entries)
    .filter(([name]) => !name.endsWith('/'))
    .map(([name, data]) => ({ path: name, bytes: data }));
}

/** From an <input type="file">. A picked folder is always one upload. */
export async function readPickedFiles(list: FileList, isFolder = false): Promise<IncomingFile[][]> {
  const files = Array.from(list);
  const perFile = await Promise.all(files.map((f) => fromFile(f, f.webkitRelativePath || f.name)));
  return isFolder ? [perFile.flat()] : groupPicks(perFile);
}

function readEntry(entry: FileSystemEntry): Promise<IncomingFile[]> {
  if (entry.isFile) {
    return new Promise((resolve, reject) =>
      (entry as FileSystemFileEntry).file((f) => fromFile(f, entry.fullPath.replace(/^\//, '')).then(resolve, reject), reject),
    );
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // readEntries returns results in batches; keep reading until it returns none.
  const readAll = (acc: FileSystemEntry[]): Promise<FileSystemEntry[]> =>
    new Promise((resolve, reject) =>
      reader.readEntries((batch) => (batch.length ? readAll([...acc, ...batch]).then(resolve, reject) : resolve(acc)), reject),
    );
  return readAll([]).then((children) => Promise.all(children.map(readEntry))).then((n) => n.flat());
}

/** From a drag-and-drop, including dropped folders (each dropped folder is one upload). */
export async function readDroppedItems(transfer: DataTransfer): Promise<IncomingFile[][]> {
  const entries = Array.from(transfer.items)
    .map((item) => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => !!e);
  if (entries.length > 0) return groupPicks(await Promise.all(entries.map(readEntry)));
  return readPickedFiles(transfer.files);
}
