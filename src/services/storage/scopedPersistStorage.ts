import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';
import {
  canPersistActiveAccount,
  getAccountSessionContext,
  getActiveStorageKey,
} from '../../features/auth/accountSessionState';

/**
 * Refuse writes whose stamped owner does not match the active session.
 * Prevents a late persist from tab A landing in tab B's active key after a switch.
 */
export function persistValueMatchesActiveOwner(value: string): boolean {
  try {
    const parsed = JSON.parse(value) as {
      state?: {
        accountOwnerKind?: string | null;
        accountOwnerUserId?: string | null;
      };
    };
    const stampKind = parsed?.state?.accountOwnerKind ?? null;
    const stampUser = parsed?.state?.accountOwnerUserId ?? null;
    const ctx = getAccountSessionContext();
    if (ctx.owner.kind === 'guest') {
      if (stampKind === 'user') return false;
      if (typeof stampUser === 'string' && stampUser.length > 0) return false;
      return true;
    }
    if (stampKind === 'guest') return false;
    if (stampUser && stampUser !== ctx.owner.userId) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Zustand persist storage that routes reads/writes to the active account
 * namespace. Writes are ignored while the session is transitioning so the
 * previous owner's key is never overwritten with empty/cleared memory.
 */
export function createScopedPersistStorage(): StateStorage {
  return {
    getItem: async (_name) => {
      try {
        const key = getActiveStorageKey();
        return await AsyncStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: async (_name, value) => {
      if (!canPersistActiveAccount()) {
        return;
      }
      if (!persistValueMatchesActiveOwner(value)) {
        return;
      }
      try {
        const key = getActiveStorageKey();
        // Capture key before await so a mid-write bind cannot redirect the destination.
        const destination = key;
        const active = getActiveStorageKey();
        if (destination !== active) return;
        if (!canPersistActiveAccount()) return;
        await AsyncStorage.setItem(destination, value);
      } catch {
        // Fail closed on storage errors — never throw into UI/sync paths.
      }
    },
    removeItem: async (_name) => {
      if (!canPersistActiveAccount()) {
        return;
      }
      try {
        const key = getActiveStorageKey();
        await AsyncStorage.removeItem(key);
      } catch {
        // ignore
      }
    },
  };
}
