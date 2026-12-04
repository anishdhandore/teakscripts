import type { ReactNode } from 'react';
import type { SaveStatus } from '../../hooks/useCloudLibrary';
import { orderForRail, relativeTime } from '../../lib/library/library';
import { AddMenu } from './AddMenu';
import type { Library } from '../../lib/library/types';

interface RailProps {
  library: Library;
  now: number;
  saveStatus: SaveStatus;
  onSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onNew: () => void;
  onUpload: (files: FileList) => void;
  isUploading: boolean;
  account: ReactNode;
  /** Page images by resume id; missing ones show a placeholder. */
  thumbnails: Record<string, string>;
}

const SAVE_LABEL: Record<SaveStatus, string> = {
  loading: 'Loading your resumes…',
  saving: 'Saving…',
  saved: 'Saved to your account',
  error: "Couldn't save. Retrying…",
};

export function Rail({ library, now, saveStatus, onSelect, onToggleFavorite, onNew, onUpload, isUploading, account, thumbnails }: RailProps) {
  const items = orderForRail(library);
  return (
    <aside className="rail">
      <header className="rail-head">
        <span className="brand-mark" aria-hidden="true">T</span>
        <span className="brand-words">
          <span className="brand-name">TeakScripts</span>
          <span className="brand-sub">ai resume editor</span>
        </span>
      </header>

      <div className="rail-label">
        <span id="editions-label">Editions</span>
        <AddMenu disabled={isUploading} onNew={onNew} onFiles={onUpload} />
      </div>

      <nav className="gallery" aria-labelledby="editions-label">
        <ul>
          {items.map((item) => {
            const isCurrent = item.id === library.currentId;
            return (
              <li key={item.id} className="edition" aria-current={isCurrent ? 'true' : undefined}>
                <button type="button" className="edition-select" onClick={() => onSelect(item.id)}>
                  <span className={`thumb ${thumbnails[item.id] ? '' : 'pending'}`} aria-hidden="true">
                    {thumbnails[item.id] && <img src={thumbnails[item.id]} alt="" width={46} height={60} />}
                    {item.upload && <span className="thumb-tag">{item.upload.kind === 'latex' ? 'TeX' : 'PDF'}</span>}
                  </span>
                  <span className="edition-body">
                    <span className="edition-name">{item.title}</span>
                    <span className="edition-meta">{relativeTime(item.updatedAt, now)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`fav ${item.favorite ? 'on' : ''}`}
                  aria-pressed={item.favorite}
                  aria-label={`Pin ${item.title} to the top`}
                  title={item.favorite ? 'Unpin' : 'Pin to top'}
                  onClick={() => onToggleFavorite(item.id)}
                >
                  {item.favorite ? '★' : '☆'}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <footer className="rail-foot">
        <span className={`save save-${saveStatus}`} aria-live="polite">
          <i className="save-dot" aria-hidden="true" />
          {SAVE_LABEL[saveStatus]}
        </span>
        {account}
      </footer>
    </aside>
  );
}
