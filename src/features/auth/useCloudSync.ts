import { useEffect, useRef } from 'react';
import { shouldResetDayTargetsOnUserChange } from '../../domain/day-targets';
import {
  shouldKeepLocalBodyAfterCloudPull,
  shouldResetBodyProgressOnAuthChange,
} from '../../domain/body-progress';
import { useAuth } from './useAuth';
import { pullBodyProgressSlice } from '../../services/supabase/bodyProgress';
import { pushToCloud, syncWithCloud } from '../../services/supabase/sync';
import { useAppStore, useStoreHydrated } from '../../store/useAppStore';

const DEBOUNCE_MS = 2500;

/** Auto-sync when signed in; debounced push on local changes. */
export function useCloudSync() {
  const hydrated = useStoreHydrated();
  const { user, isSignedIn, configured } = useAuth();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || !configured || !isSignedIn || !user) return;

    if (lastUserRef.current !== user.id) {
      // Day targets ainda não syncam: limpar na troca de conta evita vazamento device-local.
      if (shouldResetDayTargetsOnUserChange(lastUserRef.current, user.id)) {
        useAppStore.getState().resetDayTargets();
        // Snapshot de geração também é device-local — limpar na troca de conta.
        useAppStore.getState().setMealPlanGenerationMeta(null);
      }
      const bodyState = useAppStore.getState();
      if (
        shouldResetBodyProgressOnAuthChange({
          previousAuthUserId: lastUserRef.current,
          nextAuthUserId: user.id,
          persistedOwnerUserId: bodyState.bodyProgressOwnerUserId,
          entries: bodyState.bodyProgressEntries,
          profile: bodyState.bodyProfile,
        })
      ) {
        useAppStore.getState().resetBodyProgressState();
      }
      lastUserRef.current = user.id;
      useAppStore.getState().setBodyProgressOwnerUserId(user.id);
      useAppStore.getState().setBodyProgressSyncStatus('syncing');
      pullBodyProgressSlice(user.id)
        .then((result) => {
          if (!result.ok) {
            useAppStore.getState().setBodyProgressSyncStatus('error');
            return;
          }
          const local = useAppStore.getState();
          if (
            shouldKeepLocalBodyAfterCloudPull({
              syncStatus: local.bodyProgressSyncStatus,
              localEntriesCount: local.bodyProgressEntries.length,
              cloudEntriesCount: result.entries.length,
            })
          ) {
            useAppStore.getState().setBodyProgressOwnerUserId(user.id);
            useAppStore.getState().setBodyProgressSyncStatus('error');
            return;
          }
          useAppStore.getState().setBodyProfile(result.profile);
          useAppStore.getState().setBodyProgressEntries(result.entries);
          useAppStore.getState().setBodyProgressOwnerUserId(user.id);
          useAppStore.getState().setBodyProgressSyncStatus('ok');
          useAppStore.getState().setBodyProgressLastSyncedAt(new Date().toISOString());
        })
        .catch(() => {
          useAppStore.getState().setBodyProgressSyncStatus('error');
        });
      syncWithCloud(user.id).catch(() => undefined);
    }
  }, [hydrated, configured, isSignedIn, user]);

  useEffect(() => {
    if (!hydrated || !configured || !isSignedIn || !user) return;

    const unsub = useAppStore.subscribe((state, prev) => {
      const changed =
        state.profile.updatedAt !== prev.profile.updatedAt ||
        state.loggedMeals !== prev.loggedMeals ||
        state.plannedMeals !== prev.plannedMeals ||
        state.recipes !== prev.recipes ||
        state.shopping !== prev.shopping ||
        state.mealPlanSummary !== prev.mealPlanSummary;

      if (!changed) return;

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        pushToCloud(user.id).catch(() => undefined);
      }, DEBOUNCE_MS);
    });

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [hydrated, configured, isSignedIn, user]);
}

export async function manualSync(userId: string) {
  return syncWithCloud(userId);
}
