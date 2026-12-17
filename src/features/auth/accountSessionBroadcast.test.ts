import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const memory = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => memory.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      memory.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      memory.delete(key);
    }),
  },
}));

import {
  createInitialSessionContext,
  withOwner,
  withPhase,
} from '../../domain/account-isolation';
import { __resetAccountSessionForTests } from './accountSession';
import {
  __resetAccountSessionBroadcastForTests,
  startAccountSessionBroadcast,
  stopAccountSessionBroadcast,
} from './accountSessionBroadcast';
import {
  __resetAccountSessionStateForTests,
  setAccountSessionContext,
} from './accountSessionState';

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = [];
  name: string;
  listeners: Array<(event: MessageEvent) => void> = [];
  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instances.push(this);
  }
  postMessage(data: unknown) {
    for (const instance of FakeBroadcastChannel.instances) {
      if (instance === this) continue;
      for (const listener of instance.listeners) {
        listener({ data } as MessageEvent);
      }
    }
  }
  addEventListener(_type: string, listener: (event: MessageEvent) => void) {
    this.listeners.push(listener);
  }
  close() {
    this.listeners = [];
  }
}

describe('accountSessionBroadcast', () => {
  const originalBC = globalThis.BroadcastChannel;

  beforeEach(() => {
    memory.clear();
    FakeBroadcastChannel.instances = [];
    // @ts-expect-error test stub
    globalThis.BroadcastChannel = FakeBroadcastChannel;
    __resetAccountSessionBroadcastForTests();
    __resetAccountSessionForTests();
    __resetAccountSessionStateForTests();
  });

  afterEach(() => {
    stopAccountSessionBroadcast();
    globalThis.BroadcastChannel = originalBC;
  });

  it('reconciles when a peer announces a different owner', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
        'account_ready',
      ),
    );

    const resolve = vi.fn(async () => 'user-b');
    startAccountSessionBroadcast({ resolveAuthUserId: resolve });

    const peer = new FakeBroadcastChannel('slainte-account-session-v1');
    peer.postMessage({
      type: 'slainte-account-owner',
      ownerUserId: 'user-b',
      epoch: 9,
      sentAt: new Date().toISOString(),
    });

    await vi.waitFor(() => {
      expect(resolve).toHaveBeenCalled();
    });
  });

  it('ignores same-owner peer announcements', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
        'account_ready',
      ),
    );
    const resolve = vi.fn(async () => 'user-a');
    startAccountSessionBroadcast({ resolveAuthUserId: resolve });

    const peer = new FakeBroadcastChannel('slainte-account-session-v1');
    peer.postMessage({
      type: 'slainte-account-owner',
      ownerUserId: 'user-a',
      epoch: 1,
      sentAt: new Date().toISOString(),
    });

    await new Promise((r) => setTimeout(r, 30));
    expect(resolve).not.toHaveBeenCalled();
  });
});
