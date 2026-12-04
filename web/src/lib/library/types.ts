import type { Resume } from '../resume/types';

/** A stored file of an uploaded edition, relative to the edition's folder. */
export interface UploadFile {
  readonly path: string;
  readonly size: number;
}

/** An uploaded edition: a PDF, or a LaTeX project (compiled in the browser in a later milestone). */
export interface UploadInfo {
  readonly kind: 'pdf' | 'latex';
  readonly files: readonly UploadFile[];
  /** Main .tex of a LaTeX project. */
  readonly mainTex: string | null;
  /** PDF to display: the uploaded PDF, or one that came with the LaTeX project. */
  readonly pdfPath: string | null;
}

/** One saved resume ("edition") in the user's library: either structured content or an upload. */
export interface LibraryItem {
  readonly id: string;
  /** The edition's name in the sidebar, e.g. "Backend SWE". Not the person's name. */
  readonly title: string;
  readonly favorite: boolean;
  /** Milliseconds since epoch of the last edit. */
  readonly updatedAt: number;
  /** Structured content, edited in TeakScripts. Null for uploads. */
  readonly resume: Resume | null;
  /** Uploaded files. Null for structured resumes. */
  readonly upload: UploadInfo | null;
}

export interface Library {
  readonly currentId: string | null;
  readonly items: readonly LibraryItem[];
}
