/**
 * Typed environment access for Expo.
 *
 * Security note: EXPO_PUBLIC_* vars ship in the client bundle.
 * For production, route Gemini calls through a backend proxy and keep the key server-side.
 *
 * EXPO_PUBLIC_USE_MACRO_CONSISTENCY (default OFF — só ON com "true"):
 * - ON: bloqueia save quando o usuário ALTERA metas nutricionais inconsistentes.
 * - OFF: save compatível com o comportamento anterior (sem bloqueio).
 *
 * A flag NÃO controla:
 * - funções puras Atwater (sempre disponíveis);
 * - aviso inline informativo no Perfil;
 * - ação manual “Recalcular carboidratos”;
 * - normalização determinística do payload do gerador de cardápio (proteção interna,
 *   sem mutar o store; meta impossível falha com erro controlado).
 *
 * EXPO_PUBLIC_USE_DAY_TARGETS (default OFF — só ON com "true"):
 * - ON: Hoje/Semana usam meta efetiva por data (override → agenda → perfil).
 * - OFF: Hoje/Semana usam profile.dailyGoals (source flag_off); /schedule não altera metas.
 *
 * EXPO_PUBLIC_USE_MULTI_TARGET_MEAL_PLAN (default OFF — só ON com "true"):
 * - Multi-target efetivo = useDayTargets && useMultiTargetMealPlan.
 * - Ambos ON: Dieta gera cardápio V2 com metas por dia (exige Edge, exceto mock/E2E).
 * - Caso contrário: Dieta permanece V1 mono-meta.
 *
 * EXPO_PUBLIC_USE_BODY_PROGRESS (default OFF — só ON com "true"):
 * - ON: Perfil mostra Evolução corporal e rota /progress.
 * - OFF: UI anterior; dados cloud podem existir sem exposição.
 *
 * EXPO_PUBLIC_USE_DARK_THEME (default OFF — só ON com "true"):
 * - ON: ThemeProvider may follow the OS color scheme (after full migration).
 * - OFF: always light. Keep OFF until every screen uses themed tokens.
 *
 * EXPO_PUBLIC_USE_FITNESS_NAV (default OFF — só ON com "true"):
 * - ON: abas Hoje / Dieta / Evolução / Perfil; meal/shopping/markets ocultos;
 *       /profile → /me; Treino permanece oculto até o Workout Engine.
 * - OFF: navegação legada (5 abas). Não ativa dark mode, body progress ou Treino.
 *
 * EXPO_PUBLIC_USE_MANUAL_MEAL_ENTRY (default OFF — só ON com "true"):
 * - ON: registo manual de refeição (nome + kcal/P/C/F) e formulário honesto
 *       para “item esquecido” após foto.
 * - OFF: UI de registo manual oculta; “item esquecido” com macros fabricados
 *       permanece desativado (nunca inventa 40 kcal / P2 C5 F1).
 */
import { parseBodyProgressFlag } from '../domain/body-progress';
import { parseDayTargetsFlag } from '../domain/day-targets';
import {
  isMultiTargetMealPlanEnabled,
  parseMultiTargetMealPlanFlag,
} from '../domain/meal-plan-targets';
import { parseDarkThemeFlag } from './parseDarkThemeFlag';
import { parseFitnessNavFlag } from './parseFitnessNavFlag';
import { parseMacroConsistencyFlag } from './parseMacroConsistencyFlag';
import { parseManualMealEntryFlag } from './parseManualMealEntryFlag';

export { parseBodyProgressFlag } from '../domain/body-progress';
export { parseMacroConsistencyFlag } from './parseMacroConsistencyFlag';
export { parseDarkThemeFlag } from './parseDarkThemeFlag';
export { parseFitnessNavFlag } from './parseFitnessNavFlag';
export { parseManualMealEntryFlag } from './parseManualMealEntryFlag';
export { parseDayTargetsFlag } from '../domain/day-targets';
export {
  parseMultiTargetMealPlanFlag,
  isMultiTargetMealPlanEnabled,
} from '../domain/meal-plan-targets';

export const env = {
  geminiApiKey: process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '',
  aiMock: process.env.EXPO_PUBLIC_AI_MOCK !== 'false',
  useEdgeMealPlan: process.env.EXPO_PUBLIC_USE_EDGE_MEAL_PLAN === 'true',
  useMacroConsistency: parseMacroConsistencyFlag(
    process.env.EXPO_PUBLIC_USE_MACRO_CONSISTENCY,
  ),
  useDayTargets: parseDayTargetsFlag(process.env.EXPO_PUBLIC_USE_DAY_TARGETS),
  useMultiTargetMealPlan: parseMultiTargetMealPlanFlag(
    process.env.EXPO_PUBLIC_USE_MULTI_TARGET_MEAL_PLAN,
  ),
  useBodyProgress: parseBodyProgressFlag(process.env.EXPO_PUBLIC_USE_BODY_PROGRESS),
  useDarkTheme: parseDarkThemeFlag(process.env.EXPO_PUBLIC_USE_DARK_THEME),
  useFitnessNav: parseFitnessNavFlag(process.env.EXPO_PUBLIC_USE_FITNESS_NAV),
  useManualMealEntry: parseManualMealEntryFlag(
    process.env.EXPO_PUBLIC_USE_MANUAL_MEAL_ENTRY,
  ),
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  isDev: __DEV__,
} as const;

/** Multi-target de cardápio só com DAY_TARGETS + MULTI_TARGET ambos ON. */
export function isMultiTargetMealPlanEffective(): boolean {
  return isMultiTargetMealPlanEnabled(env.useDayTargets, env.useMultiTargetMealPlan);
}

export function hasGeminiKey(): boolean {
  return env.geminiApiKey.length > 0;
}

export function hasSupabase(): boolean {
  return env.supabaseUrl.length > 0 && env.supabaseAnonKey.length > 0;
}
