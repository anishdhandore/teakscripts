import { unzipSync } from 'fflate';
import { MAX_TOTAL_BYTES, type IncomingFile } from './classify';

/**
 * Turns what the user picked or dropped into a flat list of files with relative paths:
 * single files, a chosen folder, a dropped folder, or a .zip (unpacked in the browser).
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

/** From an <input type="file"> (with or without `webkitdirectory`). */
export async function readPickedFiles(list: FileList): Promise<IncomingFile[]> {
  const files = Array.from(list);
  const nested = await Promise.all(files.map((f) => fromFile(f, f.webkitRelativePath || f.name)));
  return nested.flat();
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

/** From a drag-and-drop, including dropped folders. */
export async function readDroppedItems(transfer: DataTransfer): Promise<IncomingFile[]> {
  const entries = Array.from(transfer.items)
    .map((item) => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => !!e);
  if (entries.length > 0) return (await Promise.all(entries.map(readEntry))).flat();
  return readPickedFiles(transfer.files);
}
