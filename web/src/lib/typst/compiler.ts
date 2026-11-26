import { $typst, TypstSnippet } from '@myriaddreamin/typst.ts/dist/esm/contrib/snippet.mjs';

/**
 * In-browser Typst compiler. The WASM files come from jsDelivr (pinned to the npm version we
 * install) so the ~11 MB download doesn't count against Vercel bandwidth.
 */
const TYPST_TS_VERSION = '0.7.0';
const CDN = 'https://cdn.jsdelivr.net/npm/@myriaddreamin';

const COMPILER_WASM = `${CDN}/typst-ts-web-compiler@${TYPST_TS_VERSION}/pkg/typst_ts_web_compiler_bg.wasm`;
const RENDERER_WASM = `${CDN}/typst-ts-renderer@${TYPST_TS_VERSION}/pkg/typst_ts_renderer_bg.wasm`;

const FONT_FILES = [
  'Lato-Reg.ttf',
  'Lato-Lig.ttf',
  'Lato-Bol.ttf',
  'Lato-RegIta.ttf',
  'Raleway-ExtraLight.otf',
  'Raleway-Medium.otf',
] as const;

let configured = false;

function configure(): void {
  if (configured) return;
  configured = true;
  $typst.setCompilerInitOptions({ getModule: () => COMPILER_WASM });
  $typst.setRendererInitOptions({ getModule: () => RENDERER_WASM });
  $typst.use(
    TypstSnippet.disableDefaultFontAssets(),
    TypstSnippet.preloadFonts(FONT_FILES.map((f) => `/fonts/${f}`)),
  );
}

/** The compiler isn't safe for concurrent calls, so every job runs one after another. */
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

export interface CompileInput {
  readonly template: string;
  readonly data: string;
}

export function compileSvg({ template, data }: CompileInput): Promise<string> {
  configure();
  return enqueue(() => $typst.svg({ mainContent: template, inputs: { resume: data } }));
}

export async function compilePdf({ template, data }: CompileInput): Promise<Uint8Array> {
  configure();
  const pdf = await enqueue(() => $typst.pdf({ mainContent: template, inputs: { resume: data } }));
  if (!pdf) throw new Error('The compiler returned no PDF.');
  return pdf;
}

/** Typst errors arrive as strings or arrays of diagnostics; reduce them to one readable line. */
export function describeCompileError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const match = raw.match(/message:\s*"([^"]+)"/);
  return match ? match[1] : raw.slice(0, 300);
}
