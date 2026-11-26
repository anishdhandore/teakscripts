import { useState } from 'react';
import type { Library, LibraryItem } from '../lib/library/types';

export interface CompareState {
  readonly isComparing: boolean;
  /** The edition on the right; defaults to any edition other than the selected one. */
  readonly rightItem: LibraryItem | null;
  readonly toggle: () => void;
  readonly stop: () => void;
  readonly setRightId: (id: string) => void;
}

/** The studio's Compare: the selected edition on the left, a chosen one on the right. */
export function useCompare(library: Library): CompareState {
  const [isComparing, setIsComparing] = useState(false);
  const [rightId, setRightId] = useState<string | null>(null);

  const rightItem =
    library.items.find((i) => i.id === rightId) ??
    library.items.find((i) => i.id !== library.currentId) ??
    library.items.find((i) => i.id === library.currentId) ??
    null;

  return {
    isComparing,
    rightItem,
    toggle: () => setIsComparing((c) => !c),
    stop: () => setIsComparing(false),
    setRightId,
  };
}
