import {
  canPersistForSession,
  captureSyncOperationContext,
  createInitialSessionContext,
  isAccountReady,
  isSyncContextValid,
  storageKeyForOwner,
  type SessionContext,
  type SyncOperationContext,
} from '../../domain/account-isolation';

type Listener = () => void;

let context: SessionContext = createInitialSessionContext();
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

export function getAccountSessionContext(): SessionContext {
  return context;
}

export function setAccountSessionContext(next: SessionContext): void {
  context = next;
  notify();
}

export function subscribeAccountSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isAccountSessionReady(): boolean {
  return isAccountReady(context);
}

export function canPersistActiveAccount(): boolean {
  return canPersistForSession(context);
}

export function getActiveStorageKey(): string {
  return storageKeyForOwner(context.owner);
}

export function captureAccountSyncContext(ownerUserId: string): SyncOperationContext | null {
  return captureSyncOperationContext(context, ownerUserId);
}

export function isAccountSyncContextValid(operation: SyncOperationContext): boolean {
  return isSyncContextValid(context, operation);
}

/** Test helper — reset module state between isolation tests. */
export function __resetAccountSessionStateForTests(): void {
  context = createInitialSessionContext();
}
