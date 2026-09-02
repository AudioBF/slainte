import {
  normalizeBodyProgressEntries,
  type BodyProfile,
  type BodyProgressEntry,
} from '../../domain/body-progress';
import { getSupabase } from './client';
import {
  bodyEntryToRow,
  bodyProfileToRow,
  rowToBodyEntry,
  rowToBodyProfile,
  type CloudBodyEntryRow,
} from './bodyProgressTypes';

export type BodySyncResult =
  | { ok: true; updatedAt: string }
  | { ok: false; error: string };

export async function pullBodyProfile(userId: string): Promise<
  { ok: true; profile: BodyProfile } | { ok: false; error: string }
> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const { data, error } = await supabase
    .from('profiles')
    .select('height_cm, target_weight_kg, target_direction')
    .eq('id', userId)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  return { ok: true, profile: rowToBodyProfile(data) };
}

export async function pushBodyProfile(
  userId: string,
  profile: BodyProfile,
): Promise<BodySyncResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('profiles')
    .update({
      ...bodyProfileToRow(profile),
      updated_at: now,
    })
    .eq('id', userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true, updatedAt: now };
}

export async function pullBodyProgressEntries(userId: string): Promise<
  { ok: true; entries: BodyProgressEntry[] } | { ok: false; error: string }
> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const { data, error } = await supabase
    .from('body_progress_entries')
    .select('*')
    .eq('user_id', userId)
    .order('date_iso', { ascending: false });

  if (error) return { ok: false, error: error.message };
  const rows = (data ?? []) as CloudBodyEntryRow[];
  const entries = rows
    .map(rowToBodyEntry)
    .filter((entry): entry is BodyProgressEntry => entry != null);
  return { ok: true, entries: normalizeBodyProgressEntries(entries) };
}

export async function upsertBodyProgressEntry(
  userId: string,
  entry: BodyProgressEntry,
): Promise<{ ok: true; entry: BodyProgressEntry } | { ok: false; error: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };
  if (entry.userId !== userId) {
    return { ok: false, error: 'Não é possível gravar evolução de outra conta.' };
  }

  const payload = bodyEntryToRow({ ...entry, userId });
  const { data, error } = await supabase
    .from('body_progress_entries')
    .upsert(payload, { onConflict: 'user_id,date_iso' })
    .select('*')
    .single();

  if (error) return { ok: false, error: error.message };
  const saved = rowToBodyEntry(data as CloudBodyEntryRow);
  if (!saved) return { ok: false, error: 'Resposta inválida ao guardar o registro.' };
  return { ok: true, entry: saved };
}

export async function deleteBodyProgressEntry(
  userId: string,
  entryId: string,
): Promise<BodySyncResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('body_progress_entries')
    .delete()
    .eq('id', entryId)
    .eq('user_id', userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true, updatedAt: now };
}

export async function pullBodyProgressSlice(userId: string): Promise<
  | { ok: true; profile: BodyProfile; entries: BodyProgressEntry[] }
  | { ok: false; error: string }
> {
  const [profileResult, entriesResult] = await Promise.all([
    pullBodyProfile(userId),
    pullBodyProgressEntries(userId),
  ]);
  if (!profileResult.ok) return profileResult;
  if (!entriesResult.ok) return entriesResult;
  return { ok: true, profile: profileResult.profile, entries: entriesResult.entries };
}
