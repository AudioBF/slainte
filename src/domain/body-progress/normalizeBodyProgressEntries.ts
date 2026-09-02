import type { BodyProgressEntry } from './types';

function cloneEntry(entry: BodyProgressEntry): BodyProgressEntry {
  return {
    ...entry,
    waistCm: entry.waistCm ?? null,
    chestCm: entry.chestCm ?? null,
    hipsCm: entry.hipsCm ?? null,
    armCm: entry.armCm ?? null,
    thighCm: entry.thighCm ?? null,
    notes: entry.notes ?? null,
  };
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isEntryShape(raw: unknown): raw is BodyProgressEntry {
  if (!raw || typeof raw !== 'object') return false;
  const e = raw as Partial<BodyProgressEntry>;
  return (
    typeof e.id === 'string' &&
    e.id.length > 0 &&
    typeof e.userId === 'string' &&
    typeof e.dateISO === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(e.dateISO) &&
    isFinitePositive(e.weightKg) &&
    typeof e.createdAt === 'string' &&
    typeof e.updatedAt === 'string'
  );
}

/**
 * Normaliza a lista sem mutar o input.
 * Descarta inválidos. UNIQUE(dateISO): mantém o de updatedAt mais recente.
 * Ordenação de saída: dateISO desc, depois createdAt desc.
 */
export function normalizeBodyProgressEntries(raw: unknown): BodyProgressEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid = raw.filter(isEntryShape).map(cloneEntry);
  const byDate = new Map<string, BodyProgressEntry>();
  for (const entry of valid) {
    const existing = byDate.get(entry.dateISO);
    if (!existing) {
      byDate.set(entry.dateISO, entry);
      continue;
    }
    const newer =
      new Date(entry.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()
        ? entry
        : existing;
    byDate.set(entry.dateISO, newer);
  }
  return Array.from(byDate.values()).sort((a, b) => {
    if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

/** Cronológico crescente (início → atual). Não muta o input. */
export function sortEntriesAscending(
  entries: readonly BodyProgressEntry[],
): BodyProgressEntry[] {
  return [...entries].sort((a, b) => {
    if (a.dateISO !== b.dateISO) return a.dateISO < b.dateISO ? -1 : 1;
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });
}

export function deriveStartingWeight(
  entries: readonly BodyProgressEntry[],
): number | null {
  const sorted = sortEntriesAscending(entries);
  return sorted[0]?.weightKg ?? null;
}

export function deriveCurrentWeight(
  entries: readonly BodyProgressEntry[],
): number | null {
  const sorted = sortEntriesAscending(entries);
  return sorted[sorted.length - 1]?.weightKg ?? null;
}

export function derivePreviousWeight(
  entries: readonly BodyProgressEntry[],
): number | null {
  const sorted = sortEntriesAscending(entries);
  if (sorted.length < 2) return null;
  return sorted[sorted.length - 2]?.weightKg ?? null;
}

export function countEntriesInPeriod(
  entries: readonly BodyProgressEntry[],
  days: number,
  referenceDateISO: string,
): number {
  if (days < 0) return 0;
  const [y, m, d] = referenceDateISO.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const ref = Date.UTC(y, m - 1, d);
  const windowStart = ref - days * 86_400_000;
  return entries.filter((entry) => {
    const [ey, em, ed] = entry.dateISO.split('-').map(Number);
    const t = Date.UTC(ey, em - 1, ed);
    return t >= windowStart && t <= ref;
  }).length;
}
