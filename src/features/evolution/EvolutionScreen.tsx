import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Section } from '../../components/Section';
import { SegmentedControl } from '../../components/SegmentedControl';
import { SLOT_EMOJI, SLOT_LABELS } from '../../constants/meals';
import { env } from '../../lib/env';
import {
  formatDateLabel,
  selectMealsForDate,
  sumComponentMacros,
} from '../../store/selectors';
import { selectHomeTodayISO } from '../../store/selectors/dayTargets';
import { useAppStore } from '../../store/useAppStore';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { NutritionWeekBars } from './NutritionWeekBars';
import { selectNutritionHistoryWeek } from './selectNutritionHistoryWeek';

type EvolutionSegment = 'nutrition' | 'body';

export function EvolutionScreen() {
  const router = useRouter();
  const loggedMeals = useAppStore((s) => s.loggedMeals);
  const profile = useAppStore((s) => s.profile);
  const dayTypeTemplates = useAppStore((s) => s.dayTypeTemplates);
  const weeklySchedule = useAppStore((s) => s.weeklySchedule);
  const dailyTargetOverrides = useAppStore((s) => s.dailyTargetOverrides);
  const setSelectedHistoryDate = useAppStore((s) => s.setSelectedHistoryDate);
  const setViewMode = useAppStore((s) => s.setViewMode);

  const [segment, setSegment] = useState<EvolutionSegment>('nutrition');
  const [drillDate, setDrillDate] = useState<string | null>(null);

  const todayISO = useMemo(() => selectHomeTodayISO(env.useDayTargets), []);

  const history = useMemo(
    () =>
      selectNutritionHistoryWeek({
        profile,
        dayTypeTemplates,
        weeklySchedule,
        dailyTargetOverrides,
        loggedMeals,
        referenceDateISO: todayISO,
        todayISO,
        flagEnabled: env.useDayTargets,
        currentBaseCalories: profile.dailyGoals.calories,
      }),
    [
      profile,
      dayTypeTemplates,
      weeklySchedule,
      dailyTargetOverrides,
      loggedMeals,
      todayISO,
    ],
  );

  const drillMeals = useMemo(
    () => (drillDate ? selectMealsForDate(loggedMeals, drillDate) : []),
    [loggedMeals, drillDate],
  );

  function openDayOnHome(dateISO: string) {
    setSelectedHistoryDate(dateISO);
    setViewMode('today');
    router.push('/');
  }

  return (
    <Screen>
      <ScreenHeader title="Evolução" subtitle="Histórico nutricional" />

      <SegmentedControl
        options={[
          { value: 'nutrition', label: 'Nutrição' },
          { value: 'body', label: 'Corpo' },
        ]}
        value={segment}
        onChange={setSegment}
      />

      {segment === 'nutrition' ? (
        <>
          <Section
            title="Últimos 7 dias"
            subtitle="Consumido real. Dias sem registo não entram como zero."
          />

          {!history || !history.hasRecords ? (
            <Card>
              <EmptyState
                title="Sem registos nesta semana"
                message="Registe refeições em Hoje ou Dieta para ver o histórico."
                actionLabel="Ir para Hoje"
                onAction={() => router.push('/')}
              />
            </Card>
          ) : (
            <>
              <Card>
                <NutritionWeekBars
                  days={history.days}
                  onSelectDay={(dateISO) => setDrillDate(dateISO)}
                />
                <Text style={[typography.caption, styles.caption]}>
                  Referência visual: meta base atual ({history.currentBaseCalories} kcal) — não é
                  meta histórica confirmada.
                </Text>
              </Card>

              <Card>
                <Text style={typography.label}>Médias nos dias registados</Text>
                <Text style={styles.avgValue}>
                  {history.averageActualMacros?.calories ?? '—'} kcal
                </Text>
                <Text style={typography.caption}>
                  {history.recordedDays} de 7 dias com refeições · denominador = dias com registo
                </Text>
                {history.averageActualMacros ? (
                  <Text style={[typography.caption, styles.macroAvg]}>
                    P {history.averageActualMacros.protein}g · C{' '}
                    {history.averageActualMacros.carbs}g · G {history.averageActualMacros.fat}g
                  </Text>
                ) : null}
              </Card>

              <Section title="Por dia" subtitle="Toque para detalhe ou abrir em Hoje" />
              <Card flat>
                {history.days.map((day, index, arr) => {
                  const isLast = index === arr.length - 1;
                  const subtitle =
                    day.status === 'future'
                      ? 'Dia futuro'
                      : day.status === 'no_log'
                        ? 'Sem registo'
                        : `${day.mealCount} refeiç${day.mealCount === 1 ? 'ão' : 'ões'} · ${Math.round(day.actual?.calories ?? 0)} kcal`;
                  return (
                    <View
                      key={day.dateISO}
                      style={!isLast ? styles.divider : undefined}
                    >
                      <ListRow
                        title={formatDateLabel(day.dateISO)}
                        subtitle={subtitle}
                        trailing={
                          day.status === 'logged'
                            ? String(Math.round(day.actual?.calories ?? 0))
                            : '—'
                        }
                        showChevron={day.status !== 'future'}
                        highlighted={day.dateISO === todayISO}
                        onPress={
                          day.status === 'future'
                            ? undefined
                            : () => {
                                setDrillDate(day.dateISO);
                              }
                        }
                      />
                    </View>
                  );
                })}
              </Card>
            </>
          )}

          {drillDate ? (
            <Section
              title={`Detalhe · ${formatDateLabel(drillDate)}`}
              action={
                <Pressable
                  onPress={() => openDayOnHome(drillDate)}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir dia em Hoje"
                  hitSlop={8}
                >
                  <Text style={styles.linkText}>Abrir em Hoje</Text>
                </Pressable>
              }
            />
          ) : null}

          {drillDate && drillMeals.length === 0 ? (
            <Card>
              <Text style={typography.body}>Nenhuma refeição registada neste dia.</Text>
            </Card>
          ) : null}

          {drillDate
            ? drillMeals.map((meal) => {
                const total = sumComponentMacros(meal.components);
                return (
                  <Card key={meal.id}>
                    <ListRow
                      icon={SLOT_EMOJI[meal.slot]}
                      eyebrow={
                        meal.fromPlan ? SLOT_LABELS[meal.slot] : 'Consumido'
                      }
                      title={meal.name}
                      subtitle={`${Math.round(total.calories)} kcal · P ${Math.round(total.protein)}g`}
                      onPress={() => router.push(`/meal-detail/${meal.id}`)}
                    />
                  </Card>
                );
              })
            : null}
        </>
      ) : (
        <Section title="Corpo" subtitle="Evolução corporal">
          <Card>
            {env.useBodyProgress ? (
              <View style={styles.avail}>
                <Text style={typography.subtitle}>Registos de peso</Text>
                <Text style={[typography.body, styles.muted]}>
                  Abra o histórico corporal para ver e editar medições reais desta conta.
                </Text>
                <Pressable
                  onPress={() => router.push('/progress')}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir evolução corporal"
                  style={styles.link}
                >
                  <Text style={styles.linkText}>Abrir evolução corporal</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.avail}>
                <Text style={typography.subtitle}>Ainda não disponível</Text>
                <Text style={[typography.body, styles.muted]}>
                  Body Progress permanece desligado. Nenhum dado fabricado é mostrado.
                </Text>
              </View>
            )}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  caption: {
    marginTop: spacing.md,
    color: colors.textMuted,
  },
  avgValue: {
    fontFamily: 'Fraunces_700Bold',
    fontSize: 28,
    color: colors.text,
    marginTop: spacing.xs,
  },
  macroAvg: {
    marginTop: spacing.sm,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    marginBottom: spacing.sm,
    paddingBottom: spacing.sm,
  },
  avail: {
    gap: spacing.sm,
  },
  muted: {
    color: colors.textMuted,
  },
  link: {
    marginTop: spacing.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.accent,
  },
});
