/**
 * Pure tab / route model for R1.2 fitness navigation.
 * No React / Expo Router imports — unit-testable.
 */

export type TabRouteName =
  | 'index'
  | 'meal'
  | 'diet'
  | 'shopping'
  | 'markets'
  | 'training'
  | 'evolution'
  | 'me';

export type VisibleTab = {
  name: TabRouteName;
  title: string;
};

export type TabModel = {
  /** Tabs shown in the bar (order matters; index first for backBehavior defaults). */
  visible: readonly VisibleTab[];
  /** Tab routes registered but without a button (`href: null`). */
  hidden: readonly TabRouteName[];
  /** Routes that exist only to redirect when the flag is OFF (still registered). */
  redirectWhenOff: readonly TabRouteName[];
};

/** Parent tab to highlight when a hidden child route is focused. */
export function parentTabFor(routeName: string): TabRouteName | null {
  switch (routeName) {
    case 'meal':
    case 'shopping':
      return 'diet';
    case 'index':
    case 'diet':
    case 'evolution':
    case 'me':
      return routeName;
    case 'markets':
    case 'training':
    default:
      return null;
  }
}

export function profileEntryHref(useFitnessNav: boolean): '/me' | '/profile' {
  return useFitnessNav ? '/me' : '/profile';
}

/** Where Body Progress redirects when the body flag is OFF. */
export function bodyProgressOffHref(useFitnessNav: boolean): '/evolution' | '/profile' {
  return useFitnessNav ? '/evolution' : '/profile';
}

export function getTabModel(useFitnessNav: boolean): TabModel {
  if (!useFitnessNav) {
    return {
      visible: [
        { name: 'index', title: 'Hoje' },
        { name: 'meal', title: 'Refeição' },
        { name: 'diet', title: 'Dieta' },
        { name: 'shopping', title: 'Compras' },
        { name: 'markets', title: 'Mercados' },
      ],
      hidden: [],
      redirectWhenOff: ['training', 'evolution', 'me'],
    };
  }

  // Owner decision: Treino stays hidden until real workout functionality.
  return {
    visible: [
      { name: 'index', title: 'Hoje' },
      { name: 'diet', title: 'Dieta' },
      { name: 'evolution', title: 'Evolução' },
      { name: 'me', title: 'Perfil' },
    ],
    hidden: ['meal', 'shopping', 'markets', 'training'],
    redirectWhenOff: [],
  };
}

export function isVisibleTab(useFitnessNav: boolean, name: TabRouteName): boolean {
  return getTabModel(useFitnessNav).visible.some((t) => t.name === name);
}

export function isHiddenTab(useFitnessNav: boolean, name: TabRouteName): boolean {
  return getTabModel(useFitnessNav).hidden.includes(name);
}
