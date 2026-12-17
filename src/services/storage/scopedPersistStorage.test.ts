import { beforeEach, describe, expect, it } from 'vitest';
import {
  createInitialSessionContext,
  withOwner,
  withPhase,
} from '../../domain/account-isolation';
import {
  __resetAccountSessionStateForTests,
  setAccountSessionContext,
} from '../../features/auth/accountSessionState';
import { persistValueMatchesActiveOwner } from './scopedPersistStorage';

function envelope(state: Record<string, unknown>) {
  return JSON.stringify({ state, version: 2 });
}

describe('persistValueMatchesActiveOwner', () => {
  beforeEach(() => {
    __resetAccountSessionStateForTests();
  });

  it('allows guest writes without user stamps', () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'guest' }, 'account_ready'),
        'account_ready',
      ),
    );
    expect(
      persistValueMatchesActiveOwner(
        envelope({ accountOwnerKind: 'guest', accountOwnerUserId: null }),
      ),
    ).toBe(true);
    expect(
      persistValueMatchesActiveOwner(
        envelope({ accountOwnerKind: 'user', accountOwnerUserId: 'a' }),
      ),
    ).toBe(false);
  });

  it('rejects foreign user stamps for the active account', () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-b' }, 'account_ready'),
        'account_ready',
      ),
    );
    expect(
      persistValueMatchesActiveOwner(
        envelope({ accountOwnerKind: 'user', accountOwnerUserId: 'user-a' }),
      ),
    ).toBe(false);
    expect(
      persistValueMatchesActiveOwner(
        envelope({ accountOwnerKind: 'user', accountOwnerUserId: 'user-b' }),
      ),
    ).toBe(true);
    expect(
      persistValueMatchesActiveOwner(
        envelope({ accountOwnerKind: 'guest', accountOwnerUserId: null }),
      ),
    ).toBe(false);
  });

  it('rejects corrupt payloads', () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'guest' }, 'account_ready'),
        'account_ready',
      ),
    );
    expect(persistValueMatchesActiveOwner('not-json')).toBe(false);
  });
});
