import { useEffect, useRef, useState } from 'react';
import { shouldResetBodyProgressOnAuthChange, shouldKeepLocalBodyAfterCloudPull } from '../../domain/body-progress';
import { pullBodyProgressSlice } from '../../services/supabase/bodyProgress';
import { pushToCloud, syncWithCloud } from '../../services/supabase/sync';
import { useAppStore } from '../../store/useAppStore';
import {
  captureAccountSyncContext,
  isAccountSessionReady,
  isAccountSyncContextValid,
  subscribeAccountSession,
} from './accountSessionState';
import { useAuth } from './useAuth';

const DEBOUNCE_MS = 2500;

function useAccountSessionReadyFlag(): boolean {
  const [ready, setReady] = useState(isAccountSessionReady());
  useEffect(() => subscribeAccountSession(() => setReady(isAccountSessionReady())), []);
  return ready;
}

/** Auto-sync when signed in; debounced push on local changes. */
export function useCloudSync() {
  const accountReady = useAccountSessionReadyFlag();
  const { user, isSignedIn, configured } = useAuth();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncGenRef = useRef(0);

  useEffect(() => {
    if (!accountReady || !configured || !isSignedIn || !user) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      syncGenRef.current += 1;
      return;
    }

    const ctx = captureAccountSyncContext(user.id);
    if (!ctx) return;

    const gen = ++syncGenRef.current;
    const bodyState = useAppStore.getState();
    if (
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: user.id,
        persistedOwnerUserId: bodyState.bodyProgressOwnerUserId,
        entries: bodyState.bodyProgressEntries,
        profile: bodyState.bodyProfile,
      })
    ) {
      useAppStore.getState().resetBodyProgressState();
      useAppStore.getState().setBodyProgressOwnerUserId(user.id);
    } else {
      useAppStore.getState().setBodyProgressOwnerUserId(user.id);
    }

    useAppStore.getState().setBodyProgressSyncStatus('syncing');
    pullBodyProgressSlice(user.id)
      .then((result) => {
        if (gen !== syncGenRef.current) return;
        if (!isAccountSyncContextValid(ctx)) return;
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
        if (gen !== syncGenRef.current) return;
        if (!isAccountSyncContextValid(ctx)) return;
        useAppStore.getState().setBodyProgressSyncStatus('error');
      });

    syncWithCloud(user.id, ctx).catch(() => undefined);

    return () => {
      syncGenRef.current += 1;
    };
  }, [accountReady, configured, isSignedIn, user]);

  useEffect(() => {
    if (!accountReady || !configured || !isSignedIn || !user) return;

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
        timerRef.current = null;
        const ctx = captureAccountSyncContext(user.id);
        if (!ctx) return;
        pushToCloud(user.id, ctx).catch(() => undefined);
      }, DEBOUNCE_MS);
    });

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [accountReady, configured, isSignedIn, user]);
}

export async function manualSync(userId: string) {
  const ctx = captureAccountSyncContext(userId);
  if (!ctx) return { ok: false as const, error: 'Sessão inválida para sincronizar.' };
  return syncWithCloud(userId, ctx);
}
