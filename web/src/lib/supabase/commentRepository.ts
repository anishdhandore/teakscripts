import type { ResumeComment } from '../comments/comments';
import { supabase } from './client';

/** Reads and writes review comments. RLS limits every query to the signed-in user's comments. */

interface CommentRow {
  id: string;
  resume_id: string;
  anchor_text: string;
  body: string;
  page: number;
  created_at: string;
}

const COLUMNS = 'id, resume_id, anchor_text, body, page, created_at';

function toComment(row: CommentRow): ResumeComment {
  return {
    id: row.id,
    resumeId: row.resume_id,
    anchorText: row.anchor_text,
    body: row.body,
    page: row.page,
    createdAt: Date.parse(row.created_at),
  };
}

export async function fetchComments(resumeId: string): Promise<ResumeComment[]> {
  const { data, error } = await supabase
    .from('resume_comments')
    .select(COLUMNS)
    .eq('resume_id', resumeId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Couldn't load comments: ${error.message}`);
  return (data as CommentRow[]).map(toComment);
}

export async function insertComment(input: {
  resumeId: string;
  anchorText: string;
  body: string;
  page: number;
}): Promise<ResumeComment> {
  const { data, error } = await supabase
    .from('resume_comments')
    .insert({ resume_id: input.resumeId, anchor_text: input.anchorText, body: input.body, page: input.page })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(`Couldn't add the comment: ${error.message}`);
  return toComment(data as CommentRow);
}

export async function removeComment(id: string): Promise<void> {
  const { error } = await supabase.from('resume_comments').delete().eq('id', id);
  if (error) throw new Error(`Couldn't delete the comment: ${error.message}`);
}

export async function removeAllComments(resumeId: string): Promise<void> {
  const { error } = await supabase.from('resume_comments').delete().eq('resume_id', resumeId);
  if (error) throw new Error(`Couldn't clear comments: ${error.message}`);
}
