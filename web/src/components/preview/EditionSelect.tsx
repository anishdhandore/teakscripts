import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

export interface EditionOption {
  readonly id: string;
  readonly title: string;
  /** Shown as a small tag, like in the sidebar. */
  readonly kind: 'latex' | 'pdf' | null;
}

interface EditionSelectProps {
  readonly value: string;
  readonly options: readonly EditionOption[];
  readonly label: string;
  readonly onChange: (id: string) => void;
}

const TAG: Record<'latex' | 'pdf', string> = { latex: 'TeX', pdf: 'PDF' };

/**
 * The edition picker above each sheet in Compare. A styled listbox instead of a native <select>,
 * whose open list is drawn by the operating system (dark, unstyled on macOS in dark mode).
 */
export function EditionSelect({ value, options, label, onChange }: EditionSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    listRef.current?.focus();
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, active]);

  function open() {
    setActive(Math.max(0, options.findIndex((o) => o.id === value)));
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  function pick(index: number) {
    const option = options[index];
    if (option && option.id !== value) onChange(option.id);
    close();
  }

  function onButtonKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open();
    }
  }

  function onListKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    const last = options.length - 1;
    const moves: Record<string, () => number> = {
      ArrowDown: () => Math.min(active + 1, last),
      ArrowUp: () => Math.max(active - 1, 0),
      Home: () => 0,
      End: () => last,
    };
    if (moves[e.key]) {
      e.preventDefault();
      setActive(moves[e.key]());
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      close();
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Type a letter to jump to the next edition starting with it.
      const letter = e.key.toLowerCase();
      const order = [...options.keys()].map((i) => (active + 1 + i) % options.length);
      const hit = order.find((i) => options[i].title.toLowerCase().startsWith(letter));
      if (hit !== undefined) setActive(hit);
    }
  }

  return (
    <div className="edition-select-wrap" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="sheet-pick"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-label={`${label}: ${selected?.title ?? ''}`}
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={onButtonKeyDown}
      >
        <span className="sheet-pick-title">{selected?.title}</span>
        <svg className="sheet-pick-chevron" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {isOpen && (
        <ul
          ref={listRef}
          id={listId}
          className="sheet-pick-list"
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onListKeyDown}
        >
          {options.map((option, index) => (
            <li
              key={option.id}
              id={`${listId}-${index}`}
              data-index={index}
              role="option"
              aria-selected={option.id === value}
              className={index === active ? 'is-active' : undefined}
              onPointerMove={() => setActive(index)}
              onClick={() => pick(index)}
            >
              <span className="sheet-pick-check" aria-hidden="true">{option.id === value ? '✓' : ''}</span>
              <span className="sheet-pick-name">{option.title}</span>
              {option.kind && <span className="sheet-pick-tag">{TAG[option.kind]}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
