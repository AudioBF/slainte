import { describe, expect, it } from 'vitest';
import {
  bodyProgressOffHref,
  getTabModel,
  isHiddenTab,
  isVisibleTab,
  parentTabFor,
  profileEntryHref,
} from './tabModel';

describe('getTabModel', () => {
  it('flag OFF preserves legacy five tabs and redirects new destinations', () => {
    const model = getTabModel(false);
    expect(model.visible.map((t) => t.name)).toEqual([
      'index',
      'meal',
      'diet',
      'shopping',
      'markets',
    ]);
    expect(model.hidden).toEqual([]);
    expect(model.redirectWhenOff).toEqual(['training', 'evolution', 'me']);
    expect(isVisibleTab(false, 'evolution')).toBe(false);
    expect(isVisibleTab(false, 'me')).toBe(false);
  });

  it('flag ON shows Hoje/Dieta/Evolução/Perfil and hides Treino + secondary workflows', () => {
    const model = getTabModel(true);
    expect(model.visible.map((t) => t.title)).toEqual([
      'Hoje',
      'Dieta',
      'Evolução',
      'Perfil',
    ]);
    expect(model.hidden).toEqual(['meal', 'shopping', 'markets', 'training']);
    expect(isVisibleTab(true, 'training')).toBe(false);
    expect(isHiddenTab(true, 'training')).toBe(true);
    expect(isHiddenTab(true, 'meal')).toBe(true);
    expect(isVisibleTab(true, 'evolution')).toBe(true);
  });
});

describe('parentTabFor', () => {
  it('maps meal and shopping to Dieta', () => {
    expect(parentTabFor('meal')).toBe('diet');
    expect(parentTabFor('shopping')).toBe('diet');
  });

  it('leaves markets and training without a parent highlight', () => {
    expect(parentTabFor('markets')).toBeNull();
    expect(parentTabFor('training')).toBeNull();
  });

  it('identity-maps primary tabs', () => {
    expect(parentTabFor('index')).toBe('index');
    expect(parentTabFor('diet')).toBe('diet');
    expect(parentTabFor('evolution')).toBe('evolution');
    expect(parentTabFor('me')).toBe('me');
  });
});

describe('href helpers', () => {
  it('profileEntryHref follows the fitness nav flag', () => {
    expect(profileEntryHref(false)).toBe('/profile');
    expect(profileEntryHref(true)).toBe('/me');
  });

  it('bodyProgressOffHref follows the fitness nav flag', () => {
    expect(bodyProgressOffHref(false)).toBe('/profile');
    expect(bodyProgressOffHref(true)).toBe('/evolution');
  });
});
