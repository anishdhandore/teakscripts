/** Review comments: text selected on the preview plus a note, as in the studio. */

export const MAX_ANCHOR = 400;
export const MAX_BODY = 600;

export interface ResumeComment {
  readonly id: string;
  readonly resumeId: string;
  readonly anchorText: string;
  readonly body: string;
  readonly page: number;
  readonly createdAt: number;
}

/** Selections span lines and tabs; store them as one readable line. */
export function cleanAnchor(selection: string): string {
  return selection.replace(/\s+/g, ' ').trim().slice(0, MAX_ANCHOR);
}

/** Returns the trimmed note, or null if there's nothing to save. */
export function cleanBody(body: string): string | null {
  const trimmed = body.trim();
  return trimmed ? trimmed.slice(0, MAX_BODY) : null;
}
