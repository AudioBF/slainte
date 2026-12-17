import { sliceBelongsToAuthenticatedUser } from '../../domain/account-isolation';
import type { SyncOperationContext } from '../../domain/account-isolation';
import {
  captureAccountSyncContext,
  isAccountSyncContextValid,
} from '../../features/auth/accountSessionState';
import { getPersistedSlice, useAppStore } from '../../store/useAppStore';
import {
  hasPersistedData,
  mergeProfile,
  mergeWithLegacyCloudSync,
} from '../../store/mergePersisted';
import { getSupabase } from './client';
import { profileToRow, rowToProfile, syncRowToSnapshot, type CloudSnapshot } from './types';

/** Day targets: `DAY_TARGETS_SYNC_STATUS = device_local_only` — sem colunas em user_sync. */

export type SyncResult =
  | { ok: true; direction: 'pull' | 'push' | 'noop'; updatedAt: string }
  | { ok: false; error: string };

function resolveSyncContext(
  userId: string,
  operation?: SyncOperationContext,
): SyncOperationContext | null {
  if (operation) {
    return isAccountSyncContextValid(operation) ? operation : null;
  }
  return captureAccountSyncContext(userId);
}

function snapshotFromStore(): CloudSnapshot {
  const state = useAppStore.getState();
  const slice = getPersistedSlice(state);
  return {
    ...slice,
    updatedAt: state.profile.updatedAt,
  };
}

function assertOwnerBoundSlice(userId: string): SyncResult | null {
  const slice = getPersistedSlice(useAppStore.getState());
  if (slice.accountOwnerKind === 'guest') {
    return { ok: false, error: 'Dados de convidado não são sincronizados.' };
  }
  if (!sliceBelongsToAuthenticatedUser(slice, userId)) {
    return { ok: false, error: 'Estado local não pertence à conta autenticada.' };
  }
  return null;
}

/** Pull cloud data if newer than local; otherwise push local to cloud. */
export async function syncWithCloud(
  userId: string,
  operation?: SyncOperationContext,
): Promise<SyncResult> {
  const ctx = resolveSyncContext(userId, operation);
  if (!ctx) return { ok: false, error: 'Sessão inválida para sincronizar.' };

  const ownershipError = assertOwnerBoundSlice(userId);
  if (ownershipError) return ownershipError;

  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  // Immutable owner-bound snapshot captured under a valid session context.
  const localSnapshot = snapshotFromStore();
  const localUpdated = new Date(localSnapshot.profile.updatedAt).getTime();

  const [{ data: profileRow, error: profileError }, { data: syncRow, error: syncError }] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_sync').select('*').eq('user_id', userId).maybeSingle(),
    ]);

  if (!isAccountSyncContextValid(ctx)) {
    return { ok: false, error: 'Sessão expirada durante a sincronização.' };
  }
  if (profileError) return { ok: false, error: profileError.message };
  if (syncError) return { ok: false, error: syncError.message };

  const cloudSyncUpdated = syncRow?.updated_at ? new Date(syncRow.updated_at).getTime() : 0;
  const cloudProfile = profileRow ? rowToProfile(profileRow) : null;
  const localSlice = getPersistedSlice(useAppStore.getState());
  const localHasData = hasPersistedData(localSlice);
  /**
   * Fresh V2 bind creates an empty shell with updatedAt=now. That timestamp must
   * not win over existing cloud rows (would wipe Account A/B private data).
   */
  const localIsEmptyShell =
    !localHasData &&
    !localSlice.profile.onboardingComplete &&
    !(localSlice.profile.displayName || '').trim();

  const shouldPullCloud =
    !!syncRow &&
    (cloudSyncUpdated > localUpdated ||
      (localIsEmptyShell &&
        (hasPersistedData(syncRowToSnapshot(syncRow, cloudProfile ?? localSnapshot.profile)) ||
          !!cloudProfile?.onboardingComplete ||
          !!(cloudProfile?.displayName || '').trim())));

  if (shouldPullCloud && syncRow) {
    const cloudSnapshot = syncRowToSnapshot(
      syncRow,
      cloudProfile ?? localSnapshot.profile,
    );
    const cloudHasData = hasPersistedData(cloudSnapshot);

    if (!cloudHasData && localHasData) {
      // Cloud sync row is newer but empty — keep local meals and push up.
    } else {
      if (!isAccountSyncContextValid(ctx)) {
        return { ok: false, error: 'Sessão expirada durante a sincronização.' };
      }
      if (!sliceBelongsToAuthenticatedUser(localSlice, userId)) {
        return { ok: false, error: 'Estado local não pertence à conta autenticada.' };
      }
      // user_sync antigo / sem day-targets → merge preserva agenda local.
      const merged = mergeWithLegacyCloudSync(localSlice, {
        profile: cloudSnapshot.profile,
        loggedMeals: cloudSnapshot.loggedMeals,
        plannedMeals: cloudSnapshot.plannedMeals,
        recipes: cloudSnapshot.recipes,
        shopping: cloudSnapshot.shopping,
        mealPlanSummary: cloudSnapshot.mealPlanSummary,
        selectedHistoryDate: cloudSnapshot.selectedHistoryDate,
      });

      useAppStore.getState().replacePersistedState(merged);
      useAppStore.getState().setLastSyncedAt(cloudSnapshot.updatedAt);
      return { ok: true, direction: 'pull', updatedAt: cloudSnapshot.updatedAt };
    }
  }

  if (!isAccountSyncContextValid(ctx)) {
    return { ok: false, error: 'Sessão expirada durante a sincronização.' };
  }

  // Empty local shell must never overwrite richer cloud rows.
  if (localIsEmptyShell && (syncRow || (cloudProfile && cloudProfile.onboardingComplete))) {
    if (cloudProfile) {
      useAppStore.getState().updateProfile(mergeProfile(localSnapshot.profile, cloudProfile));
    }
    return {
      ok: true,
      direction: 'noop',
      updatedAt: syncRow?.updated_at ?? cloudProfile?.updatedAt ?? localSnapshot.profile.updatedAt,
    };
  }

  if (profileRow && !syncRow) {
    const mergedProfile = mergeProfile(localSnapshot.profile, rowToProfile(profileRow));
    useAppStore.getState().updateProfile(mergedProfile);
  }

  return pushCapturedSnapshot(userId, ctx);
}

/** Force push local state to cloud (after login or manual sync). */
export async function pushToCloud(
  userId: string,
  operation?: SyncOperationContext,
): Promise<SyncResult> {
  const ctx = resolveSyncContext(userId, operation);
  if (!ctx) return { ok: false, error: 'Sessão inválida para sincronizar.' };

  const ownershipError = assertOwnerBoundSlice(userId);
  if (ownershipError) return ownershipError;

  return pushCapturedSnapshot(userId, ctx);
}

async function pushCapturedSnapshot(
  userId: string,
  ctx: SyncOperationContext,
): Promise<SyncResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  // Capture once — never re-read the store after awaits for the upsert body.
  const localSlice = getPersistedSlice(useAppStore.getState());
  if (!sliceBelongsToAuthenticatedUser(localSlice, userId)) {
    return { ok: false, error: 'Estado local não pertence à conta autenticada.' };
  }

  const now = new Date().toISOString();
  const profilePayload = profileToRow({ ...localSlice.profile, id: userId, updatedAt: now });
  const syncPayload = {
    user_id: userId,
    logged_meals: localSlice.loggedMeals,
    planned_meals: localSlice.plannedMeals,
    recipes: localSlice.recipes,
    shopping: localSlice.shopping,
    meal_plan_summary: localSlice.mealPlanSummary,
    selected_history_date: localSlice.selectedHistoryDate,
    updated_at: now,
  };

  const { error: profileError } = await supabase.from('profiles').upsert({
    ...profilePayload,
    updated_at: now,
  });
  if (!isAccountSyncContextValid(ctx)) {
    return { ok: false, error: 'Sessão expirada durante a sincronização.' };
  }
  if (profileError) return { ok: false, error: profileError.message };

  const { error: syncError } = await supabase.from('user_sync').upsert(syncPayload);
  if (!isAccountSyncContextValid(ctx)) {
    return { ok: false, error: 'Sessão expirada durante a sincronização.' };
  }
  if (syncError) return { ok: false, error: syncError.message };

  useAppStore.getState().updateProfile({ id: userId, updatedAt: now });
  useAppStore.getState().setLastSyncedAt(now);
  return { ok: true, direction: 'push', updatedAt: now };
}
