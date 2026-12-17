import {
  getAccountSessionContext,
  isAccountSessionReady,
} from './accountSessionState';
import { bindAccountSession } from './accountSession';

const CHANNEL_NAME = 'slainte-account-session-v1';

export type AccountSessionBroadcastMessage = {
  type: 'slainte-account-owner';
  ownerUserId: string | null;
  epoch: number;
  sentAt: string;
};

type ResolveAuthUserId = () => Promise<string | null>;

let channel: BroadcastChannel | null = null;
let started = false;
let resolveAuthUserId: ResolveAuthUserId = async () => null;

function canUseBroadcast(): boolean {
  return typeof globalThis !== 'undefined' && typeof globalThis.BroadcastChannel === 'function';
}

function currentOwnerUserId(): string | null {
  const ctx = getAccountSessionContext();
  return ctx.owner.kind === 'user' ? ctx.owner.userId : null;
}

export function publishAccountSessionOwner(): void {
  if (!channel || !isAccountSessionReady()) return;
  const ctx = getAccountSessionContext();
  const message: AccountSessionBroadcastMessage = {
    type: 'slainte-account-owner',
    ownerUserId: currentOwnerUserId(),
    epoch: ctx.epoch,
    sentAt: new Date().toISOString(),
  };
  try {
    channel.postMessage(message);
  } catch {
    // Broadcast failures must not break the active tab.
  }
}

async function reconcileFromAuthoritativeAuth(): Promise<void> {
  let userId: string | null = null;
  try {
    userId = await resolveAuthUserId();
  } catch {
    userId = null;
  }
  await bindAccountSession(userId);
  publishAccountSessionOwner();
}

async function onPeerMessage(data: unknown): Promise<void> {
  if (!data || typeof data !== 'object') return;
  const message = data as Partial<AccountSessionBroadcastMessage>;
  if (message.type !== 'slainte-account-owner') return;

  const peerOwner =
    typeof message.ownerUserId === 'string' || message.ownerUserId === null
      ? message.ownerUserId
      : undefined;
  if (peerOwner === undefined) return;

  const localOwner = currentOwnerUserId();
  if (peerOwner === localOwner) return;

  // Peer claims a different owner — re-read authoritative auth, then rebind.
  await reconcileFromAuthoritativeAuth();
}

function onVisibilityChange(): void {
  if (typeof document === 'undefined') return;
  if (document.visibilityState !== 'visible') return;
  void reconcileFromAuthoritativeAuth();
}

/**
 * Multi-tab isolation helper.
 * Supabase auth-js already BroadcastChannels auth events when available; this
 * layer reconciles AccountSession bind state and re-checks auth on tab focus.
 */
export function startAccountSessionBroadcast(options: {
  resolveAuthUserId: ResolveAuthUserId;
}): () => void {
  resolveAuthUserId = options.resolveAuthUserId;
  if (started) {
    return stopAccountSessionBroadcast;
  }
  started = true;

  if (canUseBroadcast()) {
    try {
      channel = new globalThis.BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener('message', (event: MessageEvent) => {
        void onPeerMessage(event.data);
      });
    } catch {
      channel = null;
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', onVisibilityChange);
  }

  publishAccountSessionOwner();
  return stopAccountSessionBroadcast;
}

export function stopAccountSessionBroadcast(): void {
  started = false;
  if (channel) {
    try {
      channel.close();
    } catch {
      // ignore
    }
    channel = null;
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('focus', onVisibilityChange);
  }
}

/** Test helper */
export function __resetAccountSessionBroadcastForTests(): void {
  stopAccountSessionBroadcast();
  resolveAuthUserId = async () => null;
}
