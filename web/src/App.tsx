import { useState } from 'react';
import { ResumeEditor } from './components/editor/ResumeEditor';
import { PreviewPane } from './components/preview/PreviewPane';
import { useStoredResume, type SaveStatus } from './hooks/useStoredResume';
import { useTypstPreview, type PreviewStatus } from './hooks/useTypstPreview';
import { toTemplateInput } from './lib/resume/ops';
import { SAMPLE_RESUME } from './lib/resume/sample';
import { compilePdf, describeCompileError } from './lib/typst/compiler';
import classicTemplate from './templates/classic.typ?raw';

const SAVE_LABEL: Record<SaveStatus, string> = {
  loading: 'Opening…',
  saving: 'Saving…',
  saved: 'Saved in this browser',
  error: "Couldn't save — changes are only in this tab",
};

const PREVIEW_LABEL: Record<PreviewStatus, string> = {
  loading: 'Loading compiler',
  compiling: 'Updating',
  ready: 'Up to date',
  error: 'Error',
};

function downloadBytes(bytes: Uint8Array, filename: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileNameFor(name: string): string {
  const base = name.trim().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
  return `${base || 'Resume'}_Resume.pdf`;
}

export default function App() {
  const { resume, setResume, saveStatus } = useStoredResume(SAMPLE_RESUME);
  const data = toTemplateInput(resume);
  const preview = useTypstPreview(classicTemplate, data);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function handleDownload() {
    setDownloadError(null);
    try {
      downloadBytes(await compilePdf({ template: classicTemplate, data }), fileNameFor(resume.name));
    } catch (error: unknown) {
      setDownloadError(describeCompileError(error));
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span className="brand-name">Resumelo</span>
        </div>
        <p className="status" aria-live="polite">
          <span className={`dot dot-${preview.status}`} aria-hidden="true" />
          {PREVIEW_LABEL[preview.status]}
          {preview.lastCompileMs !== null && preview.status === 'ready' && ` · ${Math.round(preview.lastCompileMs)} ms`}
          <span className="status-sep" aria-hidden="true">/</span>
          {SAVE_LABEL[saveStatus]}
        </p>
        <button type="button" className="btn-primary" onClick={handleDownload} disabled={!preview.svg}>
          Download PDF
        </button>
      </header>
      {downloadError && (
        <p className="banner-error" role="alert">
          Download failed: {downloadError}
        </p>
      )}
      <main className="workspace">
        <aside className="editor-pane">
          <ResumeEditor resume={resume} onChange={(update) => setResume((r) => update(r))} />
        </aside>
        <PreviewPane preview={preview} />
      </main>
    </div>
  );
}
