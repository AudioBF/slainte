import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  bumpEpoch,
  createInitialSessionContext,
  EMPTY_LEGACY_MIGRATION_META,
  LEGACY_APP_STATE_KEY,
  LEGACY_MIGRATION_META_KEY,
  LEGACY_QUARANTINE_KEY,
  markPromotedToGuest,
  markQuarantined,
  normalizeLegacyMigrationMeta,
  ownerFromAuthUserId,
  ownersEqual,
  planLegacyHandling,
  sliceMatchesOwner,
  stampForOwner,
  storageKeyForOwner,
  withOwner,
  withPhase,
  type AccountOwner,
  type LegacyMigrationMeta,
} from '../../domain/account-isolation';
import { createEmptyBodyProgressState } from '../../domain/body-progress';
import { createEmptyDayTargetsState } from '../../domain/day-targets';
import { createDefaultAccount } from '../profile/types';
import { todayISO } from '../../store/selectors';
import { useAppStore } from '../../store/useAppStore';
import {
  __resetAccountSessionStateForTests,
  getAccountSessionContext,
  setAccountSessionContext,
} from './accountSessionState';

export {
  canPersistActiveAccount,
  captureAccountSyncContext,
  getAccountSessionContext,
  getActiveStorageKey,
  isAccountSessionReady,
  isAccountSyncContextValid,
  subscribeAccountSession,
} from './accountSessionState';

let bindQueue: Promise<void> = Promise.resolve();

function emptyPrivateState(owner: AccountOwner) {
  const stamp = stampForOwner(owner);
  return {
    profile: createDefaultAccount(),
    loggedMeals: [],
    plannedMeals: [],
    recipes: [],
    shopping: [],
    mealPlanSummary: null as string | null,
    mealPlanGenerationMeta: null,
    selectedHistoryDate: todayISO(),
    ...createEmptyDayTargetsState(),
    ...createEmptyBodyProgressState(),
    photoDraft: null,
    lastSyncedAt: null as string | null,
    ...stamp,
  };
}

async function readMeta(): Promise<LegacyMigrationMeta> {
  try {
    const raw = await AsyncStorage.getItem(LEGACY_MIGRATION_META_KEY);
    if (!raw) return { ...EMPTY_LEGACY_MIGRATION_META };
    return normalizeLegacyMigrationMeta(JSON.parse(raw));
  } catch {
    return { ...EMPTY_LEGACY_MIGRATION_META };
  }
}

async function writeMeta(meta: LegacyMigrationMeta): Promise<void> {
  await AsyncStorage.setItem(LEGACY_MIGRATION_META_KEY, JSON.stringify(meta));
}

/**
 * Copy legacy v1 into quarantine without deleting the original.
 * R2.1: never auto-import into an authenticated namespace (profile.id match
 * is insufficient after BL-002 contamination). Guest promote only when the
 * ownership audit says the payload is local-only and clean.
 * Never logs payload contents.
 */
export async function applyLegacyStoragePolicy(owner: AccountOwner): Promise<void> {
  let meta = await readMeta();
  const legacyRaw = await AsyncStorage.getItem(LEGACY_APP_STATE_KEY);
  if (!legacyRaw) return;

  const guestRaw =
    owner.kind === 'guest' ? await AsyncStorage.getItem(storageKeyForOwner(owner)) : null;
  const userRaw =
    owner.kind === 'user' ? await AsyncStorage.getItem(storageKeyForOwner(owner)) : null;

  const plan = planLegacyHandling({
    meta,
    legacyRaw,
    guestRaw,
    userRaw,
    owner,
  });

  if (plan.quarantine) {
    const existingQuarantine = await AsyncStorage.getItem(LEGACY_QUARANTINE_KEY);
    if (!existingQuarantine) {
      await AsyncStorage.setItem(LEGACY_QUARANTINE_KEY, legacyRaw);
    }
    meta = markQuarantined(meta);
    await writeMeta(meta);
  }

  // Re-read guest after quarantine meta write — never overwrite existing V2 guest.
  if (plan.promoteToGuest && owner.kind === 'guest') {
    const latestGuest = await AsyncStorage.getItem(storageKeyForOwner(owner));
    if (!latestGuest) {
      await AsyncStorage.setItem(storageKeyForOwner(owner), legacyRaw);
      meta = markPromotedToGuest(meta);
      await writeMeta(meta);
    }
  }

  // migrateToUser intentionally unreachable after R2.1.
}

function validateOrResetHydrated(owner: AccountOwner) {
  const state = useAppStore.getState();
  if (!sliceMatchesOwner(state, owner)) {
    useAppStore.setState(emptyPrivateState(owner));
    return;
  }
  useAppStore.setState(stampForOwner(owner));
  if (owner.kind === 'user') {
    useAppStore.getState().setBodyProgressOwnerUserId(owner.userId);
  }
}

/**
 * Bind the active persistence namespace to guest or an authenticated user.
 * Serialized: overlapping auth events queue behind the previous bind.
 */
export function bindAccountSession(userId: string | null): Promise<void> {
  const nextOwner = ownerFromAuthUserId(userId);
  bindQueue = bindQueue
    .catch(() => undefined)
    .then(() => runBind(nextOwner));
  return bindQueue;
}

async function runBind(nextOwner: AccountOwner): Promise<void> {
  const current = getAccountSessionContext();
  if (ownersEqual(current.owner, nextOwner) && current.phase === 'account_ready') {
    return;
  }

  // Invalidate in-flight sync and block persistence during the switch.
  setAccountSessionContext(bumpEpoch(current, 'session_transition'));

  // Drop previous private data from active memory without writing (persist blocked).
  useAppStore.setState(emptyPrivateState(nextOwner));

  setAccountSessionContext(
    withOwner(getAccountSessionContext(), nextOwner, 'account_hydrating'),
  );

  await applyLegacyStoragePolicy(nextOwner);
  await useAppStore.persist.rehydrate();
  validateOrResetHydrated(nextOwner);

  // Ensure ownership stamps are present for subsequent persists.
  useAppStore.setState({
    ...stampForOwner(nextOwner),
    ...(nextOwner.kind === 'user'
      ? { bodyProgressOwnerUserId: nextOwner.userId }
      : { bodyProgressOwnerUserId: null }),
  });

  setAccountSessionContext(withPhase(getAccountSessionContext(), 'account_ready'));
}

export async function bootstrapAccountSession(
  resolveAuthUserId: () => Promise<string | null>,
): Promise<void> {
  setAccountSessionContext(withPhase(createInitialSessionContext(), 'auth_resolving'));
  let userId: string | null = null;
  try {
    userId = await resolveAuthUserId();
  } catch {
    userId = null;
  }
  await bindAccountSession(userId);
}

/** Test helper — reset module state between isolation tests. */
export function __resetAccountSessionForTests(): void {
  __resetAccountSessionStateForTests();
  bindQueue = Promise.resolve();
}
