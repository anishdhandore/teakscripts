import type { PreviewState } from '../../hooks/useTypstPreview';

interface PreviewPaneProps {
  preview: PreviewState;
}

/**
 * Shows the compiled page. The SVG is produced by the Typst renderer from data, not from
 * user-supplied markup: user text is passed to Typst as JSON strings and comes out escaped.
 */
export function PreviewPane({ preview }: PreviewPaneProps) {
  const { svg, status, error } = preview;
  return (
    <section className="desk" aria-label="Resume preview">
      {error && (
        <p className="preview-error" role="alert">
          Couldn't update the preview: {error}
        </p>
      )}
      {svg ? (
        <div className={`page ${status === 'compiling' ? 'is-compiling' : ''}`} dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <div className="page page-loading" aria-busy="true">
          <p>{status === 'error' ? 'The preview failed to load.' : 'Loading the compiler… (first visit only)'}</p>
        </div>
      )}
    </section>
  );
}
