import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AiBadge } from '../../src/components/AiBadge';
import { AiLoadingSkeleton } from '../../src/components/AiLoadingSkeleton';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { ChipGroup } from '../../src/components/ChipGroup';
import { DayPickerRow } from '../../src/components/DayPickerRow';
import { GoalChangeConfirmModal } from '../../src/components/GoalChangeConfirmModal';
import { InputField } from '../../src/components/InputField';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Section, SectionAction } from '../../src/components/Section';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { StatPill } from '../../src/components/StatPill';
import { MEAL_PLAN_MESSAGES, RECIPE_MESSAGES } from '../../src/constants/ai-messages';
import {
  DietDiaryView,
  selectDiaryTimeline,
  useMealPlanGenerator,
  useRecipeGenerator,
} from '../../src/features/diet';
import { hapticSuccess } from '../../src/lib/haptics';
import { DEFAULT_DAILY_GOALS, type ProfileGoal } from '../../src/features/profile';
import {
  resolveGoalChangePatch,
  type GoalChangeDecision,
} from '../../src/domain/nutrition-targets';
import { isMultiTargetMealPlanEnabled } from '../../src/domain/meal-plan-targets';
import { env } from '../../src/lib/env';
import { useToast } from '../../src/components/ToastProvider';
import {
  isPlannedMealLoggedToday,
  offsetDate,
  selectActualForDate,
  selectPlannedForDate,
  todayDayIndex,
} from '../../src/store/selectors';
import {
  selectEffectiveNutritionTargetForDate,
  selectHomeTodayISO,
} from '../../src/store/selectors/dayTargets';
import { useAppStore } from '../../src/store/useAppStore';
import { colors } from '../../src/theme/colors';
import { spacing } from '../../src/theme/tokens';
import { typography } from '../../src/theme/typography';
import type { PlannedMeal } from '../../src/types';

const GOAL_OPTIONS = [
  { value: 'lose', label: 'Emagrecimento' },
  { value: 'maintain', label: 'Manutenção' },
  { value: 'gain', label: 'Hipertrofia' },
] as const satisfies readonly { value: ProfileGoal; label: string }[];

const SLOT_LABELS: Record<string, string> = {
  breakfast: 'Café da manhã',
  lunch: 'Almoço',
  dinner: 'Jantar',
  snack: 'Lanche',
};

export default function DietScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const profile = useAppStore((s) => s.profile);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const logPlannedMeal = useAppStore((s) => s.logPlannedMeal);
  const loggedMeals = useAppStore((s) => s.loggedMeals);
  const plannedMeals = useAppStore((s) => s.plannedMeals);
  const recipes = useAppStore((s) => s.recipes);
  const selectedDietDay = useAppStore((s) => s.selectedDietDay);
  const setSelectedDietDay = useAppStore((s) => s.setSelectedDietDay);
  const mealPlanGenerationMeta = useAppStore((s) => s.mealPlanGenerationMeta);
  const dayTypeTemplates = useAppStore((s) => s.dayTypeTemplates);
  const weeklySchedule = useAppStore((s) => s.weeklySchedule);
  const dailyTargetOverrides = useAppStore((s) => s.dailyTargetOverrides);
  const shopping = useAppStore((s) => s.shopping);
  const { generate, loading: generating, error } = useMealPlanGenerator();
  const {
    generateForMeal,
    loadingMealId,
    isRecipeLoading,
    errorMealId,
    error: recipeError,
  } = useRecipeGenerator();
  const mealPlanSummary = useAppStore((s) => s.mealPlanSummary);

  const [restrictions, setRestrictions] = useState(profile.restrictions);
  const [pendingGoal, setPendingGoal] = useState<ProfileGoal | null>(null);
  const [goalDecisionBusy, setGoalDecisionBusy] = useState(false);
  const [dietSegment, setDietSegment] = useState<'diary' | 'plan'>('diary');
  const [diaryOffset, setDiaryOffset] = useState(0);

  const fitnessDiet = env.useFitnessNav;
  const manualEntry = env.useManualMealEntry;
  const displayToday = useMemo(() => selectHomeTodayISO(env.useDayTargets), []);
  const diaryDate = useMemo(
    () => offsetDate(displayToday, diaryOffset),
    [displayToday, diaryOffset],
  );

  const multiTargetEffective = isMultiTargetMealPlanEnabled(
    env.useDayTargets,
    env.useMultiTargetMealPlan,
  );
  const dayOnMultiOff = env.useDayTargets && !env.useMultiTargetMealPlan;

  const hasPlan = plannedMeals.length > 0;
  const dayMeals = plannedMeals.filter((m) => m.dayIndex === selectedDietDay);
  const canRegisterToday = selectedDietDay === todayDayIndex();
  const selectedDayMeta = mealPlanGenerationMeta?.perDay.find(
    (d) => d.dayIndex === selectedDietDay,
  );
  const selectedDayLabel =
    multiTargetEffective && selectedDayMeta?.label ? selectedDayMeta.label : null;

  const diaryTimeline = useMemo(
    () =>
      selectDiaryTimeline({
        dateISO: diaryDate,
        todayISO: displayToday,
        loggedMeals,
        plannedMeals,
      }),
    [diaryDate, displayToday, loggedMeals, plannedMeals],
  );
  const diaryActual = useMemo(
    () => selectActualForDate(loggedMeals, diaryDate),
    [loggedMeals, diaryDate],
  );
  const diaryPlanned = useMemo(
    () => selectPlannedForDate(plannedMeals, diaryDate),
    [plannedMeals, diaryDate],
  );
  const diaryTarget = useMemo(
    () =>
      selectEffectiveNutritionTargetForDate({
        profile,
        dayTypeTemplates,
        weeklySchedule,
        dailyTargetOverrides,
        dateISO: diaryDate,
        flagEnabled: env.useDayTargets,
      }),
    [
      profile,
      dayTypeTemplates,
      weeklySchedule,
      dailyTargetOverrides,
      diaryDate,
    ],
  );
  const uncheckedShopping = shopping.filter((i) => !i.checked).length;

  async function handleGenerate() {
    try {
      await generate(restrictions);
      hapticSuccess();
      showToast('Cardápio gerado');
    } catch {
      // Error message is set in useMealPlanGenerator; existing plan is preserved.
    }
  }

  function handleRegisterPlannedMeal(meal: PlannedMeal) {
    const registered = logPlannedMeal(meal);
    if (!registered) return;
    hapticSuccess();
    showToast('Refeição do plano registrada');
  }

  function openRecipe(meal: PlannedMeal) {
    if (meal.recipeId) {
      router.push(`/recipe/${meal.recipeId}`);
      return;
    }
    const match = recipes.find(
      (r) => r.name.trim().toLowerCase() === meal.name.trim().toLowerCase(),
    );
    if (match) {
      router.push(`/recipe/${match.id}`);
    }
  }

  function hasRecipe(meal: PlannedMeal) {
    if (meal.recipeId) return true;
    return recipes.some((r) => r.name.trim().toLowerCase() === meal.name.trim().toLowerCase());
  }

  async function handleGenerateRecipe(meal: PlannedMeal) {
    if (isRecipeLoading) return;

    const result = await generateForMeal(meal);
    if (!result.success) {
      if (result.error) {
        showToast(result.error, 'error');
      }
      return;
    }

    hapticSuccess();
    showToast('Receita gerada');
    router.push(`/recipe/${result.recipe.id}`);
  }

  function handleGoalChange(nextGoal: ProfileGoal) {
    if (nextGoal === profile.goal || goalDecisionBusy) return;
    setPendingGoal(nextGoal);
  }

  function handleGoalDecision(decision: GoalChangeDecision) {
    if (goalDecisionBusy) return;
    setGoalDecisionBusy(true);
    try {
      if (!pendingGoal || decision === 'cancel') {
        setPendingGoal(null);
        return;
      }
      const patch = resolveGoalChangePatch(pendingGoal, decision, DEFAULT_DAILY_GOALS);
      if (patch) updateProfile(patch);
      setPendingGoal(null);
    } finally {
      setGoalDecisionBusy(false);
    }
  }

  function findPlanned(id: string): PlannedMeal | undefined {
    return plannedMeals.find((m) => m.id === id);
  }

  return (
    <Screen>
      <ScreenHeader
        title="Dieta"
        subtitle={
          fitnessDiet
            ? 'Diário e plano semanal'
            : 'Planeje a semana — receitas quando você quiser'
        }
        right={
          fitnessDiet ? (
            <Pressable
              onPress={() => router.push('/shopping')}
              accessibilityRole="button"
              accessibilityLabel={
                uncheckedShopping > 0
                  ? `Compras, ${uncheckedShopping} itens`
                  : 'Compras'
              }
              hitSlop={8}
            >
              <Text style={styles.comprasLink}>
                {uncheckedShopping > 0 ? `Compras · ${uncheckedShopping}` : 'Compras'}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      {fitnessDiet ? (
        <>
          <Card flat>
            <View style={styles.shortcutRow}>
              <Button
                label="Fotografar refeição"
                variant="secondary"
                onPress={() => router.push('/meal')}
                style={styles.shortcutBtn}
              />
              <Button
                label="Lista de compras"
                variant="outline"
                onPress={() => router.push('/shopping')}
                style={styles.shortcutBtn}
              />
              {manualEntry ? (
                <Button
                  label="Registo manual"
                  variant="outline"
                  onPress={() =>
                    router.push({
                      pathname: '/meal-manual',
                      params: { date: displayToday },
                    })
                  }
                  style={styles.shortcutBtn}
                />
              ) : null}
            </View>
          </Card>
          <SegmentedControl
            options={[
              { value: 'diary', label: 'Diário' },
              { value: 'plan', label: 'Plano semanal' },
            ]}
            value={dietSegment}
            onChange={setDietSegment}
          />
        </>
      ) : null}

      {fitnessDiet && dietSegment === 'diary' ? (
        <>
          <View style={styles.diaryNav}>
            <Button
              label="‹"
              variant="outline"
              onPress={() => setDiaryOffset((o) => o - 1)}
              style={styles.diaryNavBtn}
            />
            <Text style={styles.diaryDate} accessibilityRole="header">
              {diaryDate === displayToday ? `Hoje · ${diaryDate}` : diaryDate}
            </Text>
            <Button
              label="›"
              variant="outline"
              disabled={diaryOffset >= 0}
              onPress={() => setDiaryOffset((o) => Math.min(0, o + 1))}
              style={styles.diaryNavBtn}
            />
          </View>
          <DietDiaryView
            timeline={diaryTimeline}
            actual={diaryActual}
            planned={diaryPlanned}
            target={diaryTarget.dailyGoals}
            targetLabel={diaryTarget.label}
            showManual={manualEntry}
            onOpenLogged={(id) => router.push(`/meal-detail/${id}`)}
            onRegisterPlanned={(id) => {
              const meal = findPlanned(id);
              if (!meal) return;
              handleRegisterPlannedMeal(meal);
            }}
            onPhotographPlanned={(id) => {
              const meal = findPlanned(id);
              if (!meal) return;
              router.push({
                pathname: '/meal',
                params: { slot: meal.slot, name: meal.name, plannedId: meal.id },
              });
            }}
            onManualPlanned={
              manualEntry
                ? (id) => {
                    const meal = findPlanned(id);
                    if (!meal) return;
                    router.push({
                      pathname: '/meal-manual',
                      params: {
                        slot: meal.slot,
                        name: meal.name,
                        plannedId: meal.id,
                        date: displayToday,
                      },
                    });
                  }
                : undefined
            }
            onOpenRecipe={(id) => {
              const meal = findPlanned(id);
              if (meal) openRecipe(meal);
            }}
            onAddMeal={() => router.push('/meal')}
            onAddManual={
              manualEntry
                ? () =>
                    router.push({
                      pathname: '/meal-manual',
                      params: { date: diaryDate === displayToday ? displayToday : diaryDate },
                    })
                : undefined
            }
          />
        </>
      ) : null}

      {!fitnessDiet || dietSegment === 'plan' ? (
        <>
      <Section
        title={hasPlan ? 'Gerar novo plano' : 'Seu plano semanal'}
        subtitle={
          hasPlan
            ? 'Ajuste objetivo ou restrições e gere outra versão'
            : 'Defina objetivo e preferências — a IA monta o cardápio'
        }
      >
        <Card flat>
          {multiTargetEffective ? (
            <Text style={styles.multiHint} accessibilityLabel="Cardápio multi-meta">
              Cardápio baseado nas metas da sua agenda semanal.
            </Text>
          ) : null}
          {dayOnMultiOff ? (
            <Text style={styles.multiHint} accessibilityLabel="Cardápio meta padrão">
              O cardápio ainda usa a meta padrão do perfil.
            </Text>
          ) : null}

          <Text style={typography.label}>Objetivo</Text>
          <ChipGroup
            options={GOAL_OPTIONS}
            value={profile.goal}
            onChange={(g) => handleGoalChange(g as ProfileGoal)}
          />

          <InputField
            label="Restrições e preferências"
            multiline
            numberOfLines={3}
            value={restrictions}
            onChangeText={setRestrictions}
            placeholder="Alergias, restrições, alimentos preferidos ou evitados, número de refeições…"
          />

          <Button
            label={generating ? 'Gerando cardápio… (até 2 min)' : 'Gerar cardápio da semana'}
            onPress={handleGenerate}
            disabled={generating}
            style={{ marginTop: spacing.lg }}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {error && hasPlan ? (
            <Text style={styles.planPreserved}>Seu plano atual foi mantido.</Text>
          ) : null}
          {generating ? (
            <AiLoadingSkeleton variant="mealPlan" messages={MEAL_PLAN_MESSAGES} active={generating} />
          ) : null}
        </Card>
      </Section>

      {hasPlan ? (
        <>
          {mealPlanSummary ? (
            <Card style={styles.summaryCard}>
              <Text style={typography.label}>Resumo do plano</Text>
              <Text style={typography.body}>{mealPlanSummary}</Text>
            </Card>
          ) : null}

          <Section
            title="Cardápio"
            subtitle="Escolha o dia — veja macros e registre refeições"
          />
          <Text style={styles.planEstimateHint}>Macros estimados do cardápio.</Text>

          <Card flat>
            <DayPickerRow
              value={selectedDietDay}
              onChange={setSelectedDietDay}
              mealCount={dayMeals.length}
            />
            {selectedDayLabel ? (
              <Text style={styles.dayMetaHint}>{selectedDayLabel}</Text>
            ) : null}
            {!canRegisterToday ? (
              <Text style={styles.registerHint}>
                Só dá para registrar refeições de hoje aqui.
              </Text>
            ) : null}
          </Card>

          {dayMeals.length === 0 ? (
            <Card>
              <Text style={typography.body}>Nenhuma refeição planejada para este dia.</Text>
            </Card>
          ) : (
            dayMeals.map((meal) => {
              const logged = isPlannedMealLoggedToday(loggedMeals, meal.id);
              const recipeAvailable = hasRecipe(meal);
              const generatingRecipe = loadingMealId === meal.id;
              return (
                <Card key={meal.id}>
                  <Pressable
                    onPress={() => recipeAvailable && openRecipe(meal)}
                    disabled={!recipeAvailable}
                    accessibilityRole={recipeAvailable ? 'button' : undefined}
                    accessibilityLabel={
                      recipeAvailable ? `Ver receita de ${meal.name}` : undefined
                    }
                  >
                    <View style={styles.mealHeader}>
                      <View style={styles.mealTitleBlock}>
                        <Text style={styles.mealTime}>
                          {meal.time} · {SLOT_LABELS[meal.slot]}
                        </Text>
                        <Text style={typography.subtitle}>{meal.name}</Text>
                        {recipeAvailable ? (
                          <Text style={styles.recipeHint}>Toque para ver receita e preparo ›</Text>
                        ) : (
                          <Text style={styles.recipeHintMuted}>
                            Toque em Gerar receita para ingredientes e passo a passo
                          </Text>
                        )}
                      </View>
                      {recipeAvailable ? <Text style={styles.chevron}>›</Text> : null}
                    </View>
                  </Pressable>

                  <AiBadge compact />
                  <StatPill
                    calories={meal.calories}
                    protein={meal.protein}
                    carbs={meal.carbs}
                    fat={meal.fat}
                  />
                  {generatingRecipe ? (
                    <AiLoadingSkeleton
                      variant="mealPlan"
                      messages={RECIPE_MESSAGES}
                      active={generatingRecipe}
                    />
                  ) : null}
                  {!recipeAvailable ? (
                    <Button
                      label={generatingRecipe ? 'Gerando receita…' : 'Gerar receita'}
                      onPress={() => handleGenerateRecipe(meal)}
                      disabled={isRecipeLoading}
                      style={styles.generateRecipeBtn}
                    />
                  ) : null}
                  <View style={styles.mealActions}>
                    <Button
                      label={logged ? 'Registrado ✓' : 'Registrar'}
                      onPress={() => handleRegisterPlannedMeal(meal)}
                      variant="outline"
                      style={styles.mealBtn}
                      disabled={logged || !canRegisterToday}
                    />
                    <Button
                      label="Fotografar"
                      onPress={() =>
                        router.push({
                          pathname: '/meal',
                          params: {
                            slot: meal.slot,
                            name: meal.name,
                            plannedId: meal.id,
                          },
                        })
                      }
                      variant="secondary"
                      style={styles.mealBtn}
                      disabled={!canRegisterToday || logged}
                    />
                  </View>
                  {recipeError && errorMealId === meal.id ? (
                    <Text style={styles.error}>{recipeError}</Text>
                  ) : null}
                </Card>
              );
            })
          )}
        </>
      ) : null}
        </>
      ) : null}

      {(!fitnessDiet || dietSegment === 'plan') ? (
        <Card style={styles.disclaimer}>
          <Text style={typography.caption}>
            Sugestão automática — não substitui orientação médica ou nutricional.
          </Text>
        </Card>
      ) : null}

      <GoalChangeConfirmModal
        visible={pendingGoal !== null}
        nextGoal={pendingGoal}
        busy={goalDecisionBusy}
        onDecision={handleGoalDecision}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  shortcutRow: {
    gap: spacing.sm,
  },
  shortcutBtn: {
    alignSelf: 'stretch',
  },
  comprasLink: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.orange,
  },
  diaryNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  diaryNavBtn: {
    width: 48,
    minWidth: 48,
    paddingVertical: 10,
  },
  diaryDate: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
    color: colors.forest,
  },
  summaryCard: {
    backgroundColor: colors.cream,
  },

  multiHint: {
    ...typography.caption,
    color: colors.sage,
    marginBottom: spacing.md,
  },
  dayMetaHint: {
    ...typography.caption,
    color: colors.sage,
    marginTop: spacing.sm,
  },
  planEstimateHint: {
    ...typography.caption,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  error: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.orange,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  planPreserved: {
    ...typography.caption,
    color: colors.sage,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  mealTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  mealTime: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.orange,
    marginBottom: spacing.xs,
  },
  recipeHint: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.sage,
    marginTop: spacing.xs,
  },
  recipeHintMuted: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.sage,
    marginTop: spacing.xs,
    opacity: 0.85,
  },
  chevron: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 24,
    color: colors.sage,
    lineHeight: 28,
  },
  mealActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  generateRecipeBtn: {
    marginTop: spacing.lg,
    paddingVertical: 10,
  },
  mealBtn: {
    flex: 1,
    paddingVertical: 10,
  },
  registerHint: {
    ...typography.caption,
    color: colors.sage,
    marginTop: spacing.sm,
  },
  disclaimer: {
    backgroundColor: colors.cream,
  },
});
