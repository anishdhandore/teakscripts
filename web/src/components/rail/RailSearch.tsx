import { useEffect, useRef } from 'react';

interface RailSearchProps {
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly onClose: () => void;
  readonly shown: number;
  readonly total: number;
}

/** Search field under "Editions". Escape clears it, and a second Escape (or empty Escape) closes it. */
export function RailSearch({ query, onQueryChange, onClose, shown, total }: RailSearchProps) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  return (
    <div className="rail-search" role="search">
      <svg className="rail-search-icon" viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12.7 12.7 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <input
        ref={input}
        type="search"
        placeholder="Search editions"
        aria-label="Search editions by name or content"
        aria-describedby="rail-search-count"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          if (query) onQueryChange('');
          else onClose();
        }}
      />
      {query && (
        <button
          type="button"
          className="rail-search-clear"
          aria-label="Clear search"
          onClick={() => {
            onQueryChange('');
            input.current?.focus();
          }}
        >
          ×
        </button>
      )}
      <span id="rail-search-count" className="rail-search-count" aria-live="polite">
        {query.trim() ? `${shown} of ${total}` : ''}
      </span>
    </div>
  );
}
