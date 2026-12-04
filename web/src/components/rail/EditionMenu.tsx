import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { menuPosition } from '../../lib/ui/menuPosition';

export interface EditionMenuAction {
  readonly label: string;
  readonly onSelect: () => void;
  readonly disabled?: boolean;
  /** Shown as a tooltip, e.g. why an action is unavailable. */
  readonly hint?: string;
  readonly isDanger?: boolean;
}

interface EditionMenuProps {
  /** Where the menu was opened (pointer position, or the item's corner for the keyboard menu key). */
  readonly at: { readonly x: number; readonly y: number };
  readonly label: string;
  readonly actions: readonly EditionMenuAction[];
  readonly onClose: () => void;
}

/** Right-click menu for an edition in the sidebar. Arrow keys move, Enter picks, Escape closes. */
export function EditionMenu({ at, label, actions, onClose }: EditionMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: at.x, top: at.y });

  // Measure once rendered, then keep the whole menu inside the window.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const size = { width: menu.offsetWidth, height: menu.offsetHeight };
    setPosition(menuPosition(at, size, { width: window.innerWidth, height: window.innerHeight }));
    menu.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [at]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) onClose();
    };
    const onBlurOrScroll = () => onClose();
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('blur', onBlurOrScroll);
    window.addEventListener('resize', onBlurOrScroll);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onBlurOrScroll);
      window.removeEventListener('resize', onBlurOrScroll);
    };
  }, [onClose]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(index + step + items.length) % items.length]?.focus();
  }

  // Rendered at the top of the page so the sidebar's scrolling and layering can't clip or cover it.
  return createPortal(
    <div
      ref={menuRef}
      className="edition-menu"
      role="menu"
      aria-label={label}
      style={{ left: position.left, top: position.top }}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          role="menuitem"
          className={action.isDanger ? 'is-danger' : undefined}
          disabled={action.disabled}
          title={action.hint}
          onClick={() => {
            onClose();
            action.onSelect();
          }}
        >
          <span>{action.label}</span>
          {action.disabled && action.hint && <small>{action.hint}</small>}
        </button>
      ))}
    </div>,
    document.body,
  );
}
