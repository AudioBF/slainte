import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { NutritionHistoryDay } from './selectNutritionHistoryWeek';

const DAY_LABELS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

type Props = {
  days: NutritionHistoryDay[];
  onSelectDay?: (dateISO: string) => void;
};

/**
 * Bars for logged days only. Missing/future days use a dashed empty track
 * so absence is never drawn as confirmed zero consumption.
 */
export function NutritionWeekBars({ days, onSelectDay }: Props) {
  const maxVal = Math.max(
    1,
    ...days.map((d) => d.chartCalories ?? 0),
    ...days.map((d) => d.target.dailyGoals.calories || 0),
  );

  return (
    <View
      style={styles.wrap}
      accessibilityRole="summary"
      accessibilityLabel="Calorias consumidas nos últimos 7 dias"
    >
      <View style={styles.row}>
        {days.map((day, index) => {
          const logged = day.status === 'logged';
          const ratio = logged && day.chartCalories != null ? day.chartCalories / maxVal : 0;
          const selectable = day.status !== 'future' && Boolean(onSelectDay);
          return (
            <Pressable
              key={day.dateISO}
              style={styles.day}
              disabled={!selectable}
              onPress={() => onSelectDay?.(day.dateISO)}
              accessibilityRole="button"
              accessibilityLabel={
                day.status === 'logged'
                  ? `${DAY_LABELS[index]}, ${Math.round(day.chartCalories ?? 0)} kcal, ${day.mealCount} refeições`
                  : day.status === 'future'
                    ? `${DAY_LABELS[index]}, dia futuro`
                    : `${DAY_LABELS[index]}, sem registo`
              }
            >
              <View style={[styles.track, !logged && styles.trackEmpty]}>
                {logged ? (
                  <View
                    style={[
                      styles.fill,
                      {
                        height: `${Math.max(ratio * 100, day.chartCalories === 0 ? 4 : 8)}%`,
                        opacity: day.recordKind === 'logged_zero' ? 0.45 : 1,
                      },
                    ]}
                  />
                ) : null}
              </View>
              <Text style={styles.label}>{DAY_LABELS[index]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={typography.caption}>
        Linha tracejada = sem registo. Barras = consumido (não inclui cardápio planejado).
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    minHeight: 96,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
  },
  track: {
    width: '72%',
    height: 72,
    borderRadius: radius.sm,
    backgroundColor: colors.track,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  trackEmpty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: 'transparent',
  },
  fill: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
  },
  label: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.textMuted,
  },
});
