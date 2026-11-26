import { useCallback, useEffect, useState } from 'react';
import { cleanAnchor, cleanBody, type ResumeComment } from '../lib/comments/comments';
import { fetchComments, insertComment, removeAllComments, removeComment } from '../lib/supabase/commentRepository';

const NO_COMMENTS: readonly ResumeComment[] = [];

export interface CommentsApi {
  readonly comments: readonly ResumeComment[];
  readonly add: (anchorText: string, body: string, page: number) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
  readonly clear: () => Promise<void>;
}

/**
 * Comments on one resume. Deleting and clearing update the list right away and roll back
 * with an error if the server refuses.
 */
export function useComments(resumeId: string | null, onError: (message: string) => void): CommentsApi {
  // Comments are stored with the resume they belong to, so switching resumes never shows stale ones.
  const [loaded, setLoaded] = useState<{ resumeId: string | null; list: readonly ResumeComment[] }>({
    resumeId: null,
    list: [],
  });
  const comments = loaded.resumeId === resumeId ? loaded.list : NO_COMMENTS;
  const setComments = useCallback(
    (update: (list: readonly ResumeComment[]) => readonly ResumeComment[]) =>
      setLoaded((l) => ({ resumeId, list: update(l.resumeId === resumeId ? l.list : NO_COMMENTS) })),
    [resumeId],
  );

  useEffect(() => {
    if (!resumeId) return;
    let cancelled = false;
    fetchComments(resumeId)
      .then((list) => {
        if (!cancelled) setLoaded({ resumeId, list });
      })
      .catch((e: unknown) => {
        if (!cancelled) onError(e instanceof Error ? e.message : 'Couldn’t load comments.');
      });
    return () => {
      cancelled = true;
    };
    // onError is a stable toast helper; reloading only depends on the resume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  const add = useCallback(
    async (anchorText: string, body: string, page: number) => {
      const note = cleanBody(body);
      if (!resumeId || !note) return;
      const saved = await insertComment({ resumeId, anchorText: cleanAnchor(anchorText), body: note, page });
      setComments((list) => [...list, saved]);
    },
    [resumeId, setComments],
  );

  const remove = useCallback(
    async (id: string) => {
      const before = comments;
      setComments((list) => list.filter((c) => c.id !== id));
      try {
        await removeComment(id);
      } catch (e: unknown) {
        setComments(() => before);
        onError(e instanceof Error ? e.message : 'Couldn’t delete the comment.');
      }
    },
    [comments, onError, setComments],
  );

  const clear = useCallback(async () => {
    if (!resumeId) return;
    const before = comments;
    setComments(() => []);
    try {
      await removeAllComments(resumeId);
    } catch (e: unknown) {
      setComments(() => before);
      onError(e instanceof Error ? e.message : 'Couldn’t clear comments.');
    }
  }, [resumeId, comments, onError, setComments]);

  return { comments, add, remove, clear };
}
