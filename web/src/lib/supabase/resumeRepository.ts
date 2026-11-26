import type { LibraryItem } from '../library/types';
import { isResume } from '../resume/validate';
import { supabase } from './client';

/** All reads and writes of resumes go through here. RLS limits every query to the signed-in user. */

interface ResumeRow {
  id: string;
  title: string;
  favorite: boolean;
  content: unknown;
  updated_at: string;
}

function toItem(row: ResumeRow): LibraryItem | null {
  if (!isResume(row.content)) return null;
  return {
    id: row.id,
    title: row.title,
    favorite: row.favorite,
    updatedAt: Date.parse(row.updated_at),
    resume: { ...row.content, id: row.id },
  };
}

export async function fetchResumes(): Promise<LibraryItem[]> {
  const { data, error } = await supabase
    .from('resumes')
    .select('id, title, favorite, content, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(`Couldn't load your resumes: ${error.message}`);
  return (data as ResumeRow[]).map(toItem).filter((i): i is LibraryItem => i !== null);
}

export async function upsertResumes(items: readonly LibraryItem[]): Promise<void> {
  if (items.length === 0) return;
  const rows = items.map((i) => ({
    id: i.id,
    title: i.title,
    favorite: i.favorite,
    content: i.resume,
    updated_at: new Date(i.updatedAt).toISOString(),
  }));
  const { error } = await supabase.from('resumes').upsert(rows);
  if (error) throw new Error(`Couldn't save: ${error.message}`);
}

export async function deleteResumes(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from('resumes').delete().in('id', ids);
  if (error) throw new Error(`Couldn't delete: ${error.message}`);
}

export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(`Couldn't delete your account: ${error.message}`);
}
