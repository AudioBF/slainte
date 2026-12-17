import {
  isBodyProfileEmpty,
  type BodyProfile,
  type BodyProgressEntry,
  type BodyProgressSyncStatus,
} from './types';

/**
 * Isolamento do slice corporal na troca de conta, incluindo cold start.
 * Não depende só de `lastUserRef` (que é null após restart).
 *
 * R2: entradas sem userId ou fatia sem dono com payload privado falham fechado.
 */
export function shouldResetBodyProgressOnAuthChange(input: {
  previousAuthUserId: string | null;
  nextAuthUserId: string;
  persistedOwnerUserId: string | null;
  entries: Pick<BodyProgressEntry, 'userId'>[];
  profile: BodyProfile;
}): boolean {
  const { previousAuthUserId, nextAuthUserId, persistedOwnerUserId, entries, profile } =
    input;

  if (persistedOwnerUserId && persistedOwnerUserId !== nextAuthUserId) return true;
  if (entries.some((entry) => entry.userId && entry.userId !== nextAuthUserId)) {
    return true;
  }
  if (previousAuthUserId && previousAuthUserId !== nextAuthUserId) return true;

  // Cold start / unknown ownership: private body payload without a matching owner
  // must not be attributed to the next account.
  const hasPrivateBody = entries.length > 0 || !isBodyProfileEmpty(profile);
  if (hasPrivateBody) {
    if (!persistedOwnerUserId) return true;
    if (entries.some((entry) => !entry.userId)) return true;
  }

  return false;
}

/**
 * Pull cloud é a fonte na sessão autenticada, mas não apaga pending local
 * quando a última gravação falhou e o cloud veio vazio.
 */
export function shouldKeepLocalBodyAfterCloudPull(input: {
  syncStatus: BodyProgressSyncStatus;
  localEntriesCount: number;
  cloudEntriesCount: number;
}): boolean {
  return (
    input.syncStatus === 'error' &&
    input.localEntriesCount > 0 &&
    input.cloudEntriesCount === 0
  );
}
