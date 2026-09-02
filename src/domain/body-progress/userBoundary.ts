import {
  isBodyProfileEmpty,
  type BodyProfile,
  type BodyProgressEntry,
  type BodyProgressSyncStatus,
} from './types';

/**
 * Isolamento do slice corporal na troca de conta, incluindo cold start.
 * Não depende só de `lastUserRef` (que é null após restart).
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

  // Cold start: perfil corporal sem dono não pode ser atribuído com segurança.
  // Entries da própria conta (userId === next) devem sobreviver à reidratação.
  if (
    !persistedOwnerUserId &&
    previousAuthUserId == null &&
    entries.length === 0 &&
    !isBodyProfileEmpty(profile)
  ) {
    return true;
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
