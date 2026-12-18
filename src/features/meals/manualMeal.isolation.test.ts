import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../store/useAppStore';

describe('manual meal account ownership boundary', () => {
  beforeEach(() => {
    useAppStore.setState({
      loggedMeals: [],
      accountOwnerKind: 'guest',
      accountOwnerUserId: null,
    });
  });

  it('guest registration stays in the active store namespace', () => {
    useAppStore.getState().logManualMeal({
      name: 'Guest meal',
      calories: 200,
      protein: 10,
      carbs: 20,
      fat: 5,
      weightGrams: 0,
      slot: 'lunch',
      date: '2026-12-18',
    });
    expect(useAppStore.getState().loggedMeals).toHaveLength(1);
    expect(useAppStore.getState().accountOwnerKind).toBe('guest');
  });

  it('authenticated registration stamps into the current account slice only', () => {
    useAppStore.setState({
      accountOwnerKind: 'user',
      accountOwnerUserId: 'user-a',
      loggedMeals: [],
    });
    useAppStore.getState().logManualMeal({
      name: 'A meal',
      calories: 300,
      protein: 20,
      carbs: 30,
      fat: 10,
      weightGrams: 0,
      slot: 'dinner',
      date: '2026-12-18',
    });
    const mealsA = [...useAppStore.getState().loggedMeals];
    expect(mealsA).toHaveLength(1);

    // Simulate account switch by replacing the in-memory slice (R2 bind path).
    useAppStore.setState({
      accountOwnerKind: 'user',
      accountOwnerUserId: 'user-b',
      loggedMeals: [],
    });
    expect(useAppStore.getState().loggedMeals).toHaveLength(0);
    useAppStore.getState().logManualMeal({
      name: 'B meal',
      calories: 100,
      protein: 5,
      carbs: 10,
      fat: 2,
      weightGrams: 0,
      slot: 'snack',
      date: '2026-12-18',
    });
    expect(useAppStore.getState().loggedMeals.map((m) => m.name)).toEqual(['B meal']);
    expect(mealsA[0].name).toBe('A meal');
  });

  it('same-account restart keeps meals when slice is restored', () => {
    useAppStore.setState({
      accountOwnerKind: 'user',
      accountOwnerUserId: 'user-a',
      loggedMeals: [],
    });
    useAppStore.getState().logManualMeal({
      name: 'Persist me',
      calories: 150,
      protein: 8,
      carbs: 15,
      fat: 4,
      weightGrams: 0,
      slot: 'breakfast',
      date: '2026-12-18',
    });
    const snapshot = useAppStore.getState().loggedMeals;
    useAppStore.setState({ loggedMeals: [] });
    useAppStore.setState({ loggedMeals: snapshot });
    expect(useAppStore.getState().loggedMeals[0].name).toBe('Persist me');
  });
});
