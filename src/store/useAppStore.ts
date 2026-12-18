import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { mockMarkets } from '../data/mock';
import {
  createEmptyDayTargetsState,
  type DailyNutritionTarget,
  type DayTypeTemplate,
  type WeeklySchedule,
  type WeeklyScheduleEntry,
  type Weekday,
} from '../domain/day-targets';
import {
  createEmptyBodyProgressState,
  type BodyProfile,
  type BodyProgressEntry,
  type BodyProgressSyncStatus,
} from '../domain/body-progress';
import { DEFAULT_DAILY_GOALS, createDefaultAccount, type UserAccount } from '../features/profile/types';
import { buildManualLoggedMeal } from '../features/meals/buildManualLoggedMeal';
import type { ParsedManualMeal } from '../features/meals/parseManualMealInput';
import { APP } from '../constants/app';
import { createId } from '../lib/id';
import { roundMacro, roundMealComponent } from '../lib/macros';
import { STORAGE_KEYS } from '../services/storage';
import {
  LoggedMeal,
  MacroTotals,
  MealComponent,
  PlannedMeal,
  Recipe,
  ShoppingItem,
} from '../types';
import {
  normalizeAccountOwnershipFields,
  normalizeBodyProgressFields,
  normalizeDayTargetsFields,
  normalizeMealPlanGenerationMetaField,
  type PersistedSlice,
} from './mergePersisted';
import type { MealPlanGenerationMeta } from '../domain/meal-plan-targets';
import { createScopedPersistStorage } from '../services/storage/scopedPersistStorage';
import {
  selectTodayActual,
  selectTodayPlanned,
  selectWeekComparison,
  todayDayIndex,
  todayISO,
} from './selectors';

const initialProfile: UserAccount = {
  ...createDefaultAccount(),
  goal: 'maintain',
  restrictions: '',
  dailyGoals: DEFAULT_DAILY_GOALS.maintain,
};

function applyComponentPatch(component: MealComponent, patch: Partial<MealComponent>): MealComponent {
  const updated = { ...component, ...patch };
  if (patch.weightGrams !== undefined && component.weightGrams > 0) {
    const ratio = patch.weightGrams / component.weightGrams;
    updated.calories = roundMacro(component.calories * ratio);
    updated.protein = roundMacro(component.protein * ratio);
    updated.carbs = roundMacro(component.carbs * ratio);
    updated.fat = roundMacro(component.fat * ratio);
  }
  return roundMealComponent(updated);
}

type AppState = PersistedSlice & {
  markets: typeof mockMarkets;
  photoDraft: MealComponent[] | null;
  selectedDietDay: number;
  viewMode: 'today' | 'week';
  lastSyncedAt: string | null;
  updateProfile: (patch: Partial<UserAccount>) => void;
  completeOnboarding: (patch: Partial<UserAccount>) => void;
  resetOnboarding: () => void;
  toggleShoppingItem: (id: string) => void;
  addShoppingItem: (name: string, quantity: string) => void;
  removeShoppingItem: (id: string) => void;
  clearCheckedShopping: () => void;
  setAllShoppingChecked: (checked: boolean) => void;
  setSelectedDietDay: (day: number) => void;
  setViewMode: (mode: 'today' | 'week') => void;
  setSelectedHistoryDate: (date: string) => void;
  setPhotoDraft: (components: MealComponent[] | null) => void;
  updatePhotoComponent: (id: string, patch: Partial<MealComponent>) => void;
  removePhotoComponent: (id: string) => void;
  addPhotoComponent: (component: MealComponent) => void;
  confirmPhotoMeal: (
    slot: LoggedMeal['slot'],
    name: string,
    options?: { plannedMealId?: string },
  ) => void;
  logPlannedMeal: (meal: PlannedMeal) => boolean;
  logManualMeal: (
    input: ParsedManualMeal & { plannedMealId?: string },
  ) => { ok: true; mealId: string } | { ok: false; reason: 'duplicate_planned' | 'invalid' };
  updateLoggedMeal: (id: string, patch: Partial<Pick<LoggedMeal, 'name' | 'slot'>>) => void;
  removeLoggedMeal: (id: string) => void;
  updateLoggedComponent: (mealId: string, componentId: string, patch: Partial<MealComponent>) => void;
  removeLoggedComponent: (mealId: string, componentId: string) => void;
  addLoggedComponent: (mealId: string, component: MealComponent) => void;
  setMealPlan: (
    plannedMeals: PlannedMeal[],
    recipes: Recipe[],
    summary?: string,
    generationMeta?: MealPlanGenerationMeta | null,
  ) => void;
  setMealPlanGenerationMeta: (meta: MealPlanGenerationMeta | null) => void;
  upsertRecipe: (recipe: Recipe) => void;
  linkPlannedMealRecipe: (plannedMealId: string, recipeId: string) => void;
  saveGeneratedRecipe: (plannedMealId: string, recipe: Recipe) => void;
  setShopping: (items: ShoppingItem[]) => void;
  replacePersistedState: (slice: PersistedSlice) => void;
  setLastSyncedAt: (iso: string | null) => void;
  setDayTypeTemplates: (templates: DayTypeTemplate[]) => void;
  upsertDayTypeTemplate: (template: DayTypeTemplate) => void;
  removeDayTypeTemplate: (templateId: string) => void;
  setWeeklySchedule: (schedule: WeeklySchedule) => void;
  setWeeklyScheduleEntry: (entry: WeeklyScheduleEntry) => void;
  removeWeeklyScheduleEntry: (weekday: Weekday) => void;
  setDailyTargetOverrides: (overrides: DailyNutritionTarget[]) => void;
  resetDayTargets: () => void;
  setBodyProfile: (profile: BodyProfile) => void;
  setBodyProgressEntries: (entries: BodyProgressEntry[]) => void;
  addBodyProgressEntry: (entry: BodyProgressEntry) => { ok: true } | { ok: false; reason: 'duplicate_date'; existing: BodyProgressEntry };
  updateBodyProgressEntry: (entry: BodyProgressEntry) => void;
  removeBodyProgressEntry: (id: string) => void;
  setBodyProgressSyncStatus: (status: BodyProgressSyncStatus) => void;
  setBodyProgressLastSyncedAt: (iso: string | null) => void;
  setBodyProgressOwnerUserId: (userId: string | null) => void;
  resetBodyProgressState: () => void;
  getTodayActual: () => MacroTotals;
  getTodayPlanned: () => MacroTotals;
  getWeekComparison: () => { planned: MacroTotals; actual: MacroTotals };
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: initialProfile,
      loggedMeals: [],
      plannedMeals: [],
      shopping: [],
      recipes: [],
      ...createEmptyDayTargetsState(),
      ...createEmptyBodyProgressState(),
      accountOwnerKind: null,
      accountOwnerUserId: null,
      markets: mockMarkets,
      photoDraft: null,
      selectedDietDay: todayDayIndex(),
      viewMode: 'today',
      mealPlanSummary: null,
      mealPlanGenerationMeta: null,
      selectedHistoryDate: todayISO(),
      lastSyncedAt: null,

      updateProfile: (patch) =>
        set((s) => ({
          profile: { ...s.profile, ...patch, updatedAt: new Date().toISOString() },
        })),

      completeOnboarding: (patch) =>
        set((s) => ({
          profile: {
            ...s.profile,
            ...patch,
            onboardingComplete: true,
            updatedAt: new Date().toISOString(),
          },
          loggedMeals: [],
          plannedMeals: [],
          recipes: [],
          shopping: [],
          mealPlanSummary: null,
          mealPlanGenerationMeta: null,
          selectedHistoryDate: todayISO(),
        })),

      resetOnboarding: () =>
        set((s) => ({
          profile: { ...s.profile, onboardingComplete: false },
        })),

      toggleShoppingItem: (id) =>
        set((s) => ({
          shopping: s.shopping.map((item) =>
            item.id === id ? { ...item, checked: !item.checked } : item,
          ),
        })),

      addShoppingItem: (name, quantity) =>
        set((s) => ({
          shopping: [
            ...s.shopping,
            { id: createId('shop'), name, quantity, checked: false, fromPlan: false },
          ],
        })),

      removeShoppingItem: (id) =>
        set((s) => ({
          shopping: s.shopping.filter((item) => item.id !== id),
        })),

      clearCheckedShopping: () =>
        set((s) => ({
          shopping: s.shopping.filter((item) => !item.checked),
        })),

      setAllShoppingChecked: (checked) =>
        set((s) => {
          if (s.shopping.length === 0) return s;
          if (s.shopping.every((item) => item.checked === checked)) return s;
          return {
            shopping: s.shopping.map((item) =>
              item.checked === checked ? item : { ...item, checked },
            ),
          };
        }),

      setMealPlan: (plannedMeals, recipes, summary, generationMeta) =>
        set((s) => ({
          plannedMeals,
          recipes,
          selectedDietDay: todayDayIndex(),
          mealPlanSummary: summary ?? null,
          mealPlanGenerationMeta:
            generationMeta === undefined
              ? s.mealPlanGenerationMeta
              : generationMeta,
          profile: { ...s.profile, updatedAt: new Date().toISOString() },
        })),

      setMealPlanGenerationMeta: (meta) => set({ mealPlanGenerationMeta: meta }),

      upsertRecipe: (recipe) =>
        set((s) => {
          const index = s.recipes.findIndex((r) => r.id === recipe.id);
          const recipes =
            index >= 0
              ? s.recipes.map((r, i) => (i === index ? recipe : r))
              : [...s.recipes, recipe];
          return {
            recipes,
            profile: { ...s.profile, updatedAt: new Date().toISOString() },
          };
        }),

      linkPlannedMealRecipe: (plannedMealId, recipeId) =>
        set((s) => ({
          plannedMeals: s.plannedMeals.map((meal) =>
            meal.id === plannedMealId ? { ...meal, recipeId } : meal,
          ),
          profile: { ...s.profile, updatedAt: new Date().toISOString() },
        })),

      saveGeneratedRecipe: (plannedMealId, recipe) =>
        set((s) => {
          const index = s.recipes.findIndex((r) => r.id === recipe.id);
          const recipes =
            index >= 0
              ? s.recipes.map((r, i) => (i === index ? recipe : r))
              : [...s.recipes, recipe];
          return {
            recipes,
            plannedMeals: s.plannedMeals.map((meal) =>
              meal.id === plannedMealId ? { ...meal, recipeId: recipe.id } : meal,
            ),
            profile: { ...s.profile, updatedAt: new Date().toISOString() },
          };
        }),

      setShopping: (items) => set({ shopping: items }),

      replacePersistedState: (slice) =>
        set({
          ...slice,
          ...normalizeDayTargetsFields(slice),
          ...normalizeBodyProgressFields(slice),
          mealPlanGenerationMeta: normalizeMealPlanGenerationMetaField(
            slice.mealPlanGenerationMeta,
          ),
        }),

      setLastSyncedAt: (iso) => set({ lastSyncedAt: iso }),

      setDayTypeTemplates: (templates) => set({ dayTypeTemplates: templates }),

      upsertDayTypeTemplate: (template) =>
        set((s) => {
          const index = s.dayTypeTemplates.findIndex((t) => t.id === template.id);
          const dayTypeTemplates =
            index >= 0
              ? s.dayTypeTemplates.map((t, i) => (i === index ? template : t))
              : [...s.dayTypeTemplates, template];
          return { dayTypeTemplates };
        }),

      removeDayTypeTemplate: (templateId) =>
        set((s) => {
          const dayTypeTemplates = s.dayTypeTemplates.filter((t) => t.id !== templateId);
          const entries = s.weeklySchedule.entries.filter((e) => e.templateId !== templateId);
          // Avoid rewriting weeklySchedule when unused — preserves agenda draft identity.
          if (entries.length === s.weeklySchedule.entries.length) {
            return { dayTypeTemplates };
          }
          return {
            dayTypeTemplates,
            weeklySchedule: { ...s.weeklySchedule, entries },
          };
        }),

      setWeeklySchedule: (schedule) => set({ weeklySchedule: schedule }),

      setWeeklyScheduleEntry: (entry) =>
        set((s) => {
          const without = s.weeklySchedule.entries.filter((e) => e.weekday !== entry.weekday);
          return {
            weeklySchedule: {
              ...s.weeklySchedule,
              entries: [...without, entry],
            },
          };
        }),

      removeWeeklyScheduleEntry: (weekday) =>
        set((s) => ({
          weeklySchedule: {
            ...s.weeklySchedule,
            entries: s.weeklySchedule.entries.filter((e) => e.weekday !== weekday),
          },
        })),

      setDailyTargetOverrides: (overrides) => set({ dailyTargetOverrides: overrides }),

      resetDayTargets: () => set(createEmptyDayTargetsState()),

      setBodyProfile: (profile) => set({ bodyProfile: profile }),
      setBodyProgressEntries: (entries) => set({ bodyProgressEntries: entries }),
      addBodyProgressEntry: (entry) => {
        const existing = get().bodyProgressEntries.find((e) => e.dateISO === entry.dateISO);
        if (existing && existing.id !== entry.id) {
          return { ok: false as const, reason: 'duplicate_date' as const, existing };
        }
        set((s) => {
          const without = s.bodyProgressEntries.filter((e) => e.id !== entry.id && e.dateISO !== entry.dateISO);
          return { bodyProgressEntries: [...without, entry] };
        });
        return { ok: true as const };
      },
      updateBodyProgressEntry: (entry) =>
        set((s) => ({
          bodyProgressEntries: s.bodyProgressEntries.map((e) => (e.id === entry.id ? entry : e)),
        })),
      removeBodyProgressEntry: (id) =>
        set((s) => ({
          bodyProgressEntries: s.bodyProgressEntries.filter((e) => e.id !== id),
        })),
      setBodyProgressSyncStatus: (status) => set({ bodyProgressSyncStatus: status }),
      setBodyProgressLastSyncedAt: (iso) => set({ bodyProgressLastSyncedAt: iso }),
      setBodyProgressOwnerUserId: (userId) => set({ bodyProgressOwnerUserId: userId }),
      resetBodyProgressState: () => set(createEmptyBodyProgressState()),

      setSelectedDietDay: (day) => set({ selectedDietDay: day }),
      setViewMode: (mode) => set({ viewMode: mode }),
      setSelectedHistoryDate: (date) => set({ selectedHistoryDate: date }),
      setPhotoDraft: (components) => set({ photoDraft: components }),

      updatePhotoComponent: (id, patch) =>
        set((s) => {
          if (!s.photoDraft) return s;
          return {
            photoDraft: s.photoDraft.map((c) =>
              c.id === id ? applyComponentPatch(c, patch) : c,
            ),
          };
        }),

      addPhotoComponent: (component) =>
        set((s) => ({
          photoDraft: s.photoDraft ? [...s.photoDraft, component] : [component],
        })),

      removePhotoComponent: (id) =>
        set((s) => {
          if (!s.photoDraft) return s;
          const next = s.photoDraft.filter((c) => c.id !== id);
          return { photoDraft: next.length ? next : null };
        }),

      confirmPhotoMeal: (slot, name, options) => {
        const { photoDraft, loggedMeals } = get();
        if (!photoDraft?.length) return;
        const today = todayISO();
        if (
          options?.plannedMealId &&
          loggedMeals.some((m) => m.date === today && m.plannedMealId === options.plannedMealId)
        ) {
          return;
        }
        const now = new Date().toISOString();
        const meal: LoggedMeal = {
          id: createId('meal'),
          date: todayISO(),
          slot,
          name,
          components: photoDraft,
          fromPlan: Boolean(options?.plannedMealId),
          plannedMealId: options?.plannedMealId,
        };
        set((s) => ({
          loggedMeals: [...s.loggedMeals, meal],
          photoDraft: null,
          selectedHistoryDate: todayISO(),
          viewMode: 'today',
          profile: { ...s.profile, updatedAt: now },
        }));
      },

      logPlannedMeal: (meal) => {
        if (meal.dayIndex !== todayDayIndex()) {
          return false;
        }
        const { loggedMeals } = get();
        const today = todayISO();
        if (loggedMeals.some((m) => m.date === today && m.plannedMealId === meal.id)) {
          return false;
        }
        const logged: LoggedMeal = {
          id: createId('meal'),
          date: today,
          slot: meal.slot,
          name: meal.name,
          fromPlan: true,
          plannedMealId: meal.id,
          components: [
            {
              id: createId('comp'),
              name: meal.name,
              weightGrams: 0,
              calories: meal.calories,
              protein: meal.protein,
              carbs: meal.carbs,
              fat: meal.fat,
            },
          ],
        };
        set((s) => ({
          loggedMeals: [...s.loggedMeals, logged],
          selectedHistoryDate: todayISO(),
          viewMode: 'today',
          profile: { ...s.profile, updatedAt: new Date().toISOString() },
        }));
        return true;
      },

      logManualMeal: (input) => {
        if (
          !input?.name ||
          !Number.isFinite(input.calories) ||
          !Number.isFinite(input.protein) ||
          !Number.isFinite(input.carbs) ||
          !Number.isFinite(input.fat) ||
          input.calories < 0 ||
          input.protein < 0 ||
          input.carbs < 0 ||
          input.fat < 0
        ) {
          return { ok: false, reason: 'invalid' };
        }
        const { loggedMeals } = get();
        if (
          input.plannedMealId &&
          loggedMeals.some(
            (m) => m.date === input.date && m.plannedMealId === input.plannedMealId,
          )
        ) {
          return { ok: false, reason: 'duplicate_planned' };
        }
        const meal = buildManualLoggedMeal(input);
        set((s) => ({
          loggedMeals: [...s.loggedMeals, meal],
          selectedHistoryDate: input.date,
          viewMode: 'today',
          profile: { ...s.profile, updatedAt: new Date().toISOString() },
        }));
        return { ok: true, mealId: meal.id };
      },

      updateLoggedMeal: (id, patch) =>
        set((s) => ({
          loggedMeals: s.loggedMeals.map((meal) =>
            meal.id === id ? { ...meal, ...patch } : meal,
          ),
        })),

      removeLoggedMeal: (id) =>
        set((s) => ({
          loggedMeals: s.loggedMeals.filter((meal) => meal.id !== id),
        })),

      updateLoggedComponent: (mealId, componentId, patch) =>
        set((s) => ({
          loggedMeals: s.loggedMeals.map((meal) => {
            if (meal.id !== mealId) return meal;
            return {
              ...meal,
              components: meal.components.map((c) =>
                c.id === componentId ? applyComponentPatch(c, patch) : c,
              ),
            };
          }),
        })),

      removeLoggedComponent: (mealId, componentId) =>
        set((s) => ({
          loggedMeals: s.loggedMeals.map((meal) => {
            if (meal.id !== mealId) return meal;
            const components = meal.components.filter((c) => c.id !== componentId);
            return components.length ? { ...meal, components } : meal;
          }),
        })),

      addLoggedComponent: (mealId, component) =>
        set((s) => ({
          loggedMeals: s.loggedMeals.map((meal) =>
            meal.id === mealId
              ? { ...meal, components: [...meal.components, component] }
              : meal,
          ),
        })),

      getTodayActual: () => selectTodayActual(get().loggedMeals),

      getTodayPlanned: () => selectTodayPlanned(get().plannedMeals),

      getWeekComparison: () => selectWeekComparison(get().loggedMeals, get().plannedMeals),
    }),
    {
      name: STORAGE_KEYS.appStateActive,
      storage: createJSONStorage(() => createScopedPersistStorage()),
      version: APP.storageVersion,
      // storageVersion permanece 2: campos day-targets / ownership são aditivos.
      // Normalização defensiva via merge (mesmo version) + migrate (se version mudar).
      migrate: (persisted, _version) => {
        const state = persisted as Partial<PersistedSlice & { profile?: Partial<UserAccount> }>;
        const profile: UserAccount = {
          ...createDefaultAccount(),
          ...state.profile,
          dailyGoals: state.profile?.dailyGoals ?? DEFAULT_DAILY_GOALS.maintain,
          onboardingComplete:
            state.profile?.onboardingComplete ??
            Boolean(state.profile?.displayName?.trim()),
        };
        return {
          ...state,
          profile,
          selectedHistoryDate: state.selectedHistoryDate ?? todayISO(),
          ...normalizeDayTargetsFields(state),
          ...normalizeBodyProgressFields(state),
          ...normalizeAccountOwnershipFields(state),
          mealPlanGenerationMeta: normalizeMealPlanGenerationMetaField(
            state.mealPlanGenerationMeta,
          ),
        } as PersistedSlice;
      },
      merge: (persisted, current) => {
        const state = (persisted ?? {}) as Partial<PersistedSlice>;
        return {
          ...current,
          ...state,
          ...normalizeDayTargetsFields(state),
          ...normalizeBodyProgressFields(state),
          ...normalizeAccountOwnershipFields(state),
          mealPlanGenerationMeta: normalizeMealPlanGenerationMetaField(
            state.mealPlanGenerationMeta,
          ),
        };
      },
      partialize: (s) => ({
        profile: s.profile,
        loggedMeals: s.loggedMeals,
        plannedMeals: s.plannedMeals,
        recipes: s.recipes,
        shopping: s.shopping,
        mealPlanSummary: s.mealPlanSummary,
        mealPlanGenerationMeta: s.mealPlanGenerationMeta,
        selectedHistoryDate: s.selectedHistoryDate,
        // Day targets + meal-plan snapshot: device-local only. Not in user_sync.
        dayTypeTemplates: s.dayTypeTemplates,
        weeklySchedule: s.weeklySchedule,
        dailyTargetOverrides: s.dailyTargetOverrides,
        bodyProfile: s.bodyProfile,
        bodyProgressEntries: s.bodyProgressEntries,
        bodyProgressOwnerUserId: s.bodyProgressOwnerUserId,
        bodyProgressSyncStatus: s.bodyProgressSyncStatus,
        bodyProgressLastSyncedAt: s.bodyProgressLastSyncedAt,
        accountOwnerKind: s.accountOwnerKind,
        accountOwnerUserId: s.accountOwnerUserId,
      }),
    },
  ),
);

/** True after persisted state has been restored from AsyncStorage. */
export function useStoreHydrated(): boolean {
  const [hydrated, setHydrated] = useState(useAppStore.persist.hasHydrated());

  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);

  return hydrated;
}

export function getPersistedSlice(state: AppState): PersistedSlice {
  return {
    profile: state.profile,
    loggedMeals: state.loggedMeals,
    plannedMeals: state.plannedMeals,
    recipes: state.recipes,
    shopping: state.shopping,
    mealPlanSummary: state.mealPlanSummary,
    mealPlanGenerationMeta: state.mealPlanGenerationMeta,
    selectedHistoryDate: state.selectedHistoryDate,
    dayTypeTemplates: state.dayTypeTemplates,
    weeklySchedule: state.weeklySchedule,
    dailyTargetOverrides: state.dailyTargetOverrides,
    bodyProfile: state.bodyProfile,
    bodyProgressEntries: state.bodyProgressEntries,
    bodyProgressOwnerUserId: state.bodyProgressOwnerUserId,
    bodyProgressSyncStatus: state.bodyProgressSyncStatus,
    bodyProgressLastSyncedAt: state.bodyProgressLastSyncedAt,
    accountOwnerKind: state.accountOwnerKind,
    accountOwnerUserId: state.accountOwnerUserId,
  };
}
