import type { AccountOwner, SessionContext, SessionPhase, SyncOperationContext } from './types';

export function createInitialSessionContext(): SessionContext {
  return {
    epoch: 0,
    owner: { kind: 'guest' },
    phase: 'bootstrapping',
  };
}

export function bumpEpoch(context: SessionContext, phase: SessionPhase): SessionContext {
  return {
    epoch: context.epoch + 1,
    owner: context.owner,
    phase,
  };
}

export function withOwner(
  context: SessionContext,
  owner: AccountOwner,
  phase: SessionPhase,
): SessionContext {
  return {
    epoch: context.epoch,
    owner,
    phase,
  };
}

export function withPhase(context: SessionContext, phase: SessionPhase): SessionContext {
  return { ...context, phase };
}

export function ownersEqual(a: AccountOwner, b: AccountOwner): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'guest' && b.kind === 'guest') return true;
  return a.kind === 'user' && b.kind === 'user' && a.userId === b.userId;
}

export function ownerFromAuthUserId(userId: string | null | undefined): AccountOwner {
  if (typeof userId === 'string' && userId.trim().length > 0) {
    return { kind: 'user', userId };
  }
  return { kind: 'guest' };
}

/**
 * Cloud sync is allowed only for an authenticated, ready session whose
 * epoch and user id still match the operation context.
 */
export function isSyncContextValid(
  session: SessionContext,
  operation: SyncOperationContext,
): boolean {
  if (session.phase !== 'account_ready') return false;
  if (session.owner.kind !== 'user') return false;
  if (session.epoch !== operation.epoch) return false;
  if (session.owner.userId !== operation.ownerUserId) return false;
  if (!operation.ownerUserId.trim()) return false;
  return true;
}

export function captureSyncOperationContext(
  session: SessionContext,
  ownerUserId: string,
): SyncOperationContext | null {
  if (session.phase !== 'account_ready') return null;
  if (session.owner.kind !== 'user') return null;
  if (session.owner.userId !== ownerUserId) return null;
  if (!ownerUserId.trim()) return null;
  return { epoch: session.epoch, ownerUserId };
}

/** Local persistence writes are allowed while hydrating or ready for the active owner. */
export function canPersistForSession(session: SessionContext): boolean {
  return session.phase === 'account_hydrating' || session.phase === 'account_ready';

}

/** Private UI must wait until the bound account finished ownership-checked hydration. */
export function isAccountReady(session: SessionContext): boolean {
  return session.phase === 'account_ready';
}
