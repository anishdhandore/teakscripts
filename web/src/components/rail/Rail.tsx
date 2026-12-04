import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import type { SaveStatus } from '../../hooks/useCloudLibrary';
import { orderForRail, relativeTime } from '../../lib/library/library';
import { AddMenu } from './AddMenu';
import type { Library, LibraryItem } from '../../lib/library/types';
import { EditionMenu, type EditionMenuAction } from './EditionMenu';
import { RailRename } from './RailRename';
import { RailSearch } from './RailSearch';
import { searchEditions } from '../../lib/library/search';

interface RailProps {
  library: Library;
  now: number;
  saveStatus: SaveStatus;
  onSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onNew: () => void;
  onUpload: (files: FileList, isFolder: boolean) => void;
  isUploading: boolean;
  account: ReactNode;
  /** Page images by resume id; missing ones show a placeholder. */
  thumbnails: Record<string, string>;
  /** Right-click menu entries for an edition; `startRename` renames it in place in the sidebar. */
  menuActionsFor: (item: LibraryItem, startRename: () => void) => readonly EditionMenuAction[];
  onRename: (id: string, title: string) => void;
}

interface OpenMenu {
  readonly item: LibraryItem;
  readonly at: { readonly x: number; readonly y: number };
}

const SAVE_LABEL: Record<SaveStatus, string> = {
  loading: 'Loading your resumes…',
  saving: 'Saving…',
  saved: 'Saved to your account',
  error: "Couldn't save. Retrying…",
};

function Thumb({ item, src }: { item: LibraryItem; src: string | undefined }) {
  return (
    <span className={`thumb ${src ? '' : 'pending'}`} aria-hidden="true">
      {src && <img src={src} alt="" width={46} height={60} />}
      {item.upload && <span className="thumb-tag">{item.upload.kind === 'latex' ? 'TeX' : 'PDF'}</span>}
    </span>
  );
}

export function Rail(props: RailProps) {
  const { library, now, saveStatus, onSelect, onToggleFavorite, onNew, onUpload, isUploading, account, thumbnails } = props;
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const allItems = orderForRail(library);
  const items = searchOpen ? searchEditions(allItems, query) : allItems;
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setQuery('');
  }, []);

  // "/" jumps to search, unless the person is typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function openMenu(e: MouseEvent<HTMLLIElement>, item: LibraryItem) {
    e.preventDefault();
    // The keyboard menu key reports (0, 0): anchor to the edition instead.
    const box = e.currentTarget.getBoundingClientRect();
    const fromKeyboard = e.clientX === 0 && e.clientY === 0;
    setMenu({ item, at: fromKeyboard ? { x: box.left + 24, y: box.top + box.height / 2 } : { x: e.clientX, y: e.clientY } });
  }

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
        <span className="rail-tools">
          <button
            type="button"
            className={`add-btn search-btn ${searchOpen ? 'is-on' : ''}`}
            aria-label="Search editions"
            aria-pressed={searchOpen}
            title="Search editions (/)"
            onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
          >
            <svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M12.7 12.7 17 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <AddMenu disabled={isUploading} onNew={onNew} onFiles={onUpload} />
        </span>
      </div>
      {searchOpen && (
        <RailSearch query={query} onQueryChange={setQuery} onClose={closeSearch} shown={items.length} total={allItems.length} />
      )}

      <nav className="gallery" aria-labelledby="editions-label">
        <ul>
          {items.map((item) => {
            const isCurrent = item.id === library.currentId;
            return (
              <li
                key={item.id}
                className={`edition ${menu?.item.id === item.id ? 'has-menu' : ''}`}
                aria-current={isCurrent ? 'true' : undefined}
                onContextMenu={(e) => openMenu(e, item)}
              >
                {renamingId === item.id ? (
                  // While renaming, the row is a plain container: an input can't live inside a button.
                  <div className="edition-select is-renaming">
                    <Thumb item={item} src={thumbnails[item.id]} />
                    <span className="edition-body">
                      <RailRename
                        value={item.title}
                        onDone={(title) => {
                          setRenamingId(null);
                          if (title !== null) props.onRename(item.id, title);
                        }}
                      />
                      <span className="edition-meta">{relativeTime(item.updatedAt, now)}</span>
                    </span>
                  </div>
                ) : (
                  <button type="button" className="edition-select" onClick={() => onSelect(item.id)} title="Right-click for more">
                    <Thumb item={item} src={thumbnails[item.id]} />
                    <span className="edition-body">
                      <span className="edition-name">{item.title}</span>
                      <span className="edition-meta">{relativeTime(item.updatedAt, now)}</span>
                    </span>
                  </button>
                )}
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
        {searchOpen && query.trim() && items.length === 0 && (
          <p className="rail-empty">
            No editions match “{query.trim()}”.
            <button type="button" className="rail-clear" onClick={() => setQuery('')}>Clear search</button>
          </p>
        )}
      </nav>
      {menu && (
        <EditionMenu
          at={menu.at}
          label={`Actions for ${menu.item.title}`}
          actions={props.menuActionsFor(menu.item, () => setRenamingId(menu.item.id))}
          onClose={closeMenu}
        />
      )}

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
