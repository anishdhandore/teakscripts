import { useEffect, useRef, useState } from 'react';
import { compileSvg, describeCompileError } from '../lib/typst/compiler';

const DEBOUNCE_MS = 120;

export type PreviewStatus = 'loading' | 'compiling' | 'ready' | 'error';

export interface PreviewState {
  readonly svg: string | null;
  readonly status: PreviewStatus;
  readonly error: string | null;
  readonly lastCompileMs: number | null;
}

/**
 * Recompile the preview shortly after the input stops changing. Only the newest result is shown,
 * and the last good page stays visible while a new one compiles or if it fails.
 */
export function useTypstPreview(template: string, data: string): PreviewState {
  const [state, setState] = useState<PreviewState>({ svg: null, status: 'loading', error: null, lastCompileMs: null });
  const latest = useRef(0);

  useEffect(() => {
    const ticket = ++latest.current;
    if (!data) return;
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, status: s.svg ? 'compiling' : 'loading' }));
      const started = performance.now();
      try {
        const svg = await compileSvg({ template, data });
        if (ticket !== latest.current) return;
        setState({ svg, status: 'ready', error: null, lastCompileMs: performance.now() - started });
      } catch (error: unknown) {
        if (ticket !== latest.current) return;
        setState((s) => ({ ...s, status: 'error', error: describeCompileError(error) }));
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [template, data]);

  return state;
}
