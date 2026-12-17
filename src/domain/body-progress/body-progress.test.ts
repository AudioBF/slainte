import { describe, expect, it } from 'vitest';
import { getDublinDateISO, isValidCivilDateISO } from '../day-targets';
import { computeHeaderMetrics } from './computeHeaderMetrics';
import { computeMovingAverage } from './computeMovingAverage';
import { computePercentChange } from './computePercentChange';
import { computeDistanceToTargetKg, computeTargetProgress } from './computeTargetProgress';
import { computeTrendDirection, hasSufficientTrendSample } from './computeTrendDirection';
import { computeWeeklyAverage } from './computeWeeklyAverage';
import { computeWeeklyChange } from './computeWeeklyChange';
import { computeWeightDelta } from './computeWeightDelta';
import {
  deriveCurrentWeight,
  derivePreviousWeight,
  deriveStartingWeight,
  normalizeBodyProgressEntries,
  sortEntriesAscending,
} from './normalizeBodyProgressEntries';
import { parseBodyProgressFlag } from './parseBodyProgressFlag';
import { createEmptyBodyProfile, type BodyProgressEntry } from './types';
import {
  shouldKeepLocalBodyAfterCloudPull,
  shouldResetBodyProgressOnAuthChange,
} from './userBoundary';
import {
  defaultDublinDateISO,
  findEntryByDateISO,
  validateBodyProfile,
  validateBodyProgressEntryInput,
  wouldViolateUniqueDate,
} from './validators';

function entry(
  patch: Partial<BodyProgressEntry> & Pick<BodyProgressEntry, 'dateISO' | 'weightKg'>,
): BodyProgressEntry {
  return {
    id: patch.id ?? `e-${patch.dateISO}`,
    userId: patch.userId ?? 'user-a',
    dateISO: patch.dateISO,
    weightKg: patch.weightKg,
    waistCm: patch.waistCm ?? null,
    notes: patch.notes ?? null,
    createdAt: patch.createdAt ?? `${patch.dateISO}T08:00:00.000Z`,
    updatedAt: patch.updatedAt ?? `${patch.dateISO}T08:00:00.000Z`,
  };
}

describe('parseBodyProgressFlag', () => {
  it('OFF por ausência / vazio / false / inválido', () => {
    expect(parseBodyProgressFlag(undefined)).toBe(false);
    expect(parseBodyProgressFlag(null)).toBe(false);
    expect(parseBodyProgressFlag('')).toBe(false);
    expect(parseBodyProgressFlag('false')).toBe(false);
    expect(parseBodyProgressFlag('TRUE')).toBe(false);
    expect(parseBodyProgressFlag('1')).toBe(false);
  });

  it('ON somente com string exata "true"', () => {
    expect(parseBodyProgressFlag('true')).toBe(true);
  });
});

describe('validators', () => {
  it('peso obrigatório e data civil Dublin válida', () => {
    expect(validateBodyProgressEntryInput({ dateISO: '2026-09-02', weightKg: 76.9 }).ok).toBe(
      true,
    );
    expect(validateBodyProgressEntryInput({ dateISO: 'bad', weightKg: 76.9 }).ok).toBe(false);
    expect(validateBodyProgressEntryInput({ dateISO: '2026-09-02', weightKg: 0 }).ok).toBe(
      false,
    );
    expect(validateBodyProgressEntryInput({ dateISO: '2026-09-02', weightKg: -1 }).ok).toBe(
      false,
    );
  });

  it('cintura opcional; inválida se presente e não positiva', () => {
    expect(
      validateBodyProgressEntryInput({ dateISO: '2026-09-02', weightKg: 80, waistCm: 92 }).ok,
    ).toBe(true);
    expect(
      validateBodyProgressEntryInput({ dateISO: '2026-09-02', weightKg: 80, waistCm: 0 }).ok,
    ).toBe(false);
  });

  it('perfil: altura e alvo nullable; direção fechada', () => {
    expect(validateBodyProfile({ heightCm: null, targetWeightKg: null }).ok).toBe(true);
    expect(validateBodyProfile({ heightCm: 177 }).ok).toBe(true);
    expect(validateBodyProfile({ heightCm: 10 }).ok).toBe(false);
    expect(validateBodyProfile({ targetDirection: 'recompose' }).ok).toBe(true);
    expect(validateBodyProfile({ targetDirection: 'bulk' as never }).ok).toBe(false);
  });

  it('unique date: segundo registro no mesmo dia viola', () => {
    const existing = [entry({ dateISO: '2026-09-02', weightKg: 80 })];
    expect(wouldViolateUniqueDate(existing, '2026-09-02')).toBe(true);
    expect(wouldViolateUniqueDate(existing, '2026-09-02', 'e-2026-09-02')).toBe(false);
    expect(wouldViolateUniqueDate(existing, '2026-09-03')).toBe(false);
    expect(findEntryByDateISO(existing, '2026-09-02')?.weightKg).toBe(80);
  });
});

describe('Dublin date', () => {
  it('default hoje usa Europe/Dublin, não UTC slice', () => {
    const instant = new Date('2026-07-01T23:30:00.000Z');
    expect(instant.toISOString().slice(0, 10)).toBe('2026-07-01');
    expect(getDublinDateISO(instant)).toBe('2026-07-02');
    expect(defaultDublinDateISO(instant)).toBe('2026-07-02');
    expect(isValidCivilDateISO('2026-09-02')).toBe(true);
  });
});

describe('derive starting/current', () => {
  it('sem registros → null', () => {
    expect(deriveStartingWeight([])).toBeNull();
    expect(deriveCurrentWeight([])).toBeNull();
    expect(derivePreviousWeight([])).toBeNull();
  });

  it('um registro: start = current; previous null', () => {
    const entries = [entry({ dateISO: '2026-08-01', weightKg: 80 })];
    expect(deriveStartingWeight(entries)).toBe(80);
    expect(deriveCurrentWeight(entries)).toBe(80);
    expect(derivePreviousWeight(entries)).toBeNull();
  });

  it('primeiro cronológico = starting; último = current', () => {
    const entries = [
      entry({ dateISO: '2026-08-20', weightKg: 78 }),
      entry({ dateISO: '2026-08-01', weightKg: 82 }),
      entry({ dateISO: '2026-08-10', weightKg: 80 }),
    ];
    expect(deriveStartingWeight(entries)).toBe(82);
    expect(deriveCurrentWeight(entries)).toBe(78);
    expect(derivePreviousWeight(entries)).toBe(80);
  });
});

describe('deltas e percent', () => {
  it('delta desde início e desde último', () => {
    expect(computeWeightDelta(82, 78)).toBe(-4);
    expect(computeWeightDelta(80, 78)).toBe(-2);
    expect(computeWeightDelta(null, 78)).toBeNull();
  });

  it('percentual de mudança', () => {
    expect(computePercentChange(80, 76)).toBe(-5);
    expect(computePercentChange(0, 76)).toBeNull();
  });
});

describe('target progress', () => {
  it('lose: 0 no início, 100 no alvo ou abaixo', () => {
    expect(computeTargetProgress(80, 70, 'lose', 80)).toBe(0);
    expect(computeTargetProgress(75, 70, 'lose', 80)).toBe(50);
    expect(computeTargetProgress(70, 70, 'lose', 80)).toBe(100);
    expect(computeTargetProgress(68, 70, 'lose', 80)).toBe(100);
  });

  it('gain: simétrico', () => {
    expect(computeTargetProgress(70, 80, 'gain', 70)).toBe(0);
    expect(computeTargetProgress(75, 80, 'gain', 70)).toBe(50);
    expect(computeTargetProgress(80, 80, 'gain', 70)).toBe(100);
  });

  it('maintain: 100 se |delta| ≤ 1 kg', () => {
    expect(computeTargetProgress(80.4, 80, 'maintain', 82)).toBe(100);
    expect(computeTargetProgress(80, 80, 'maintain', 80)).toBe(100);
  });

  it('recompose sem lógica extra → null', () => {
    expect(computeTargetProgress(78, 75, 'recompose', 80)).toBeNull();
  });

  it('sem target não inventa distância', () => {
    expect(computeDistanceToTargetKg(78, null)).toBeNull();
    expect(computeDistanceToTargetKg(78, 75)).toBe(3);
  });
});

describe('tendência', () => {
  it('1–2 registros ou span < 14 dias → insufficient', () => {
    expect(computeTrendDirection([entry({ dateISO: '2026-08-01', weightKg: 80 })])).toBe(
      'insufficient',
    );
    expect(
      computeTrendDirection([
        entry({ dateISO: '2026-08-01', weightKg: 80 }),
        entry({ dateISO: '2026-08-08', weightKg: 79 }),
      ]),
    ).toBe('insufficient');
    expect(
      hasSufficientTrendSample([
        entry({ dateISO: '2026-08-01', weightKg: 80 }),
        entry({ dateISO: '2026-08-08', weightKg: 79 }),
        entry({ dateISO: '2026-08-12', weightKg: 78 }),
      ]),
    ).toBe(false);
  });

  it('3 registros cobrindo ≥14 dias: down / up / flat', () => {
    const down = [
      entry({ dateISO: '2026-08-01', weightKg: 82 }),
      entry({ dateISO: '2026-08-08', weightKg: 80 }),
      entry({ dateISO: '2026-08-15', weightKg: 78 }),
    ];
    expect(hasSufficientTrendSample(down)).toBe(true);
    expect(computeTrendDirection(down)).toBe('down');
    expect(computeWeeklyChange(down)).toBe(-2);

    const up = [
      entry({ dateISO: '2026-08-01', weightKg: 70 }),
      entry({ dateISO: '2026-08-08', weightKg: 71 }),
      entry({ dateISO: '2026-08-15', weightKg: 72 }),
    ];
    expect(computeTrendDirection(up)).toBe('up');

    const flat = [
      entry({ dateISO: '2026-08-01', weightKg: 80 }),
      entry({ dateISO: '2026-08-08', weightKg: 80.05 }),
      entry({ dateISO: '2026-08-15', weightKg: 80.1 }),
    ];
    expect(computeTrendDirection(flat)).toBe('flat');
  });
});

describe('médias', () => {
  it('moving average e weekly average não mutam input', () => {
    const entries = [
      entry({ dateISO: '2026-08-01', weightKg: 80 }),
      entry({ dateISO: '2026-08-04', weightKg: 78 }),
      entry({ dateISO: '2026-08-08', weightKg: 76 }),
    ];
    const frozen = JSON.stringify(entries);
    const moving = computeMovingAverage(entries, 7);
    expect(moving).toHaveLength(3);
    expect(moving[0].valueKg).toBe(80);
    expect(computeWeeklyAverage(entries)).toBe(78);
    expect(JSON.stringify(entries)).toBe(frozen);
  });
});

describe('normalize unique + imutabilidade', () => {
  it('descarta inválidos e colapsa UNIQUE dateISO pelo updatedAt', () => {
    const raw = [
      { id: 'bad' },
      entry({
        id: 'old',
        dateISO: '2026-08-01',
        weightKg: 80,
        updatedAt: '2026-08-01T08:00:00.000Z',
      }),
      entry({
        id: 'new',
        dateISO: '2026-08-01',
        weightKg: 79,
        updatedAt: '2026-08-01T18:00:00.000Z',
      }),
      entry({ dateISO: '2026-08-10', weightKg: 78 }),
    ];
    const original = JSON.stringify(raw);
    const normalized = normalizeBodyProgressEntries(raw);
    expect(normalized).toHaveLength(2);
    expect(normalized[0].dateISO).toBe('2026-08-10');
    expect(normalized.find((e) => e.dateISO === '2026-08-01')?.id).toBe('new');
    expect(JSON.stringify(raw)).toBe(original);
    expect(sortEntriesAscending(normalized)[0].dateISO).toBe('2026-08-01');
  });
});

describe('header metrics', () => {
  it('um ponto: delta início 0; sem previous; sem target → distância null', () => {
    const metrics = computeHeaderMetrics(
      [entry({ dateISO: '2026-08-01', weightKg: 80 })],
      null,
    );
    expect(metrics.currentWeightKg).toBe(80);
    expect(metrics.startingWeightKg).toBe(80);
    expect(metrics.deltaFromStartKg).toBe(0);
    expect(metrics.deltaFromPreviousKg).toBeNull();
    expect(metrics.distanceToTargetKg).toBeNull();
  });
});

describe('shouldResetBodyProgressOnAuthChange', () => {
  const empty = createEmptyBodyProfile();

  it('mesmo user, owner alinhado → não resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: 'a',
        nextAuthUserId: 'a',
        persistedOwnerUserId: 'a',
        entries: [entry({ dateISO: '2026-08-01', weightKg: 80, userId: 'a' })],
        profile: empty,
      }),
    ).toBe(false);
  });

  it('troca A→B em sessão → resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: 'a',
        nextAuthUserId: 'b',
        persistedOwnerUserId: 'a',
        entries: [],
        profile: empty,
      }),
    ).toBe(true);
  });

  it('cold start: owner A, login B → resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: 'a',
        entries: [entry({ dateISO: '2026-08-01', weightKg: 80, userId: 'a' })],
        profile: empty,
      }),
    ).toBe(true);
  });

  it('cold start sem owner mas entries de A, login B → resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: null,
        entries: [entry({ dateISO: '2026-08-01', weightKg: 80, userId: 'a' })],
        profile: empty,
      }),
    ).toBe(true);
  });

  it('cold start sem owner, mesmo com entries da própria conta → resetar (fail closed R2)', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: null,
        entries: [entry({ dateISO: '2026-08-01', weightKg: 80, userId: 'b' })],
        profile: empty,
      }),
    ).toBe(true);
  });

  it('cold start com entries sem userId → resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: 'b',
        entries: [entry({ dateISO: '2026-08-01', weightKg: 80, userId: '' })],
        profile: empty,
      }),
    ).toBe(true);
  });

  it('cold start sem owner, só perfil preenchido → resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: null,
        entries: [],
        profile: { heightCm: 177, targetWeightKg: 75, targetDirection: 'lose' },
      }),
    ).toBe(true);
  });

  it('primeiro login, store vazio → não resetar', () => {
    expect(
      shouldResetBodyProgressOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: null,
        entries: [],
        profile: empty,
      }),
    ).toBe(false);
  });
});

describe('shouldKeepLocalBodyAfterCloudPull', () => {
  it('preserva local se sync falhou e cloud veio vazio', () => {
    expect(
      shouldKeepLocalBodyAfterCloudPull({
        syncStatus: 'error',
        localEntriesCount: 1,
        cloudEntriesCount: 0,
      }),
    ).toBe(true);
  });

  it('usa cloud quando há rows remotas', () => {
    expect(
      shouldKeepLocalBodyAfterCloudPull({
        syncStatus: 'error',
        localEntriesCount: 1,
        cloudEntriesCount: 2,
      }),
    ).toBe(false);
  });
});
