import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';

export type WeekStripDay = {
  dateISO: string;
  label: string;
  status: 'future' | 'no_log' | 'logged';
  actualCalories: number | null;
  targetCalories: number;
};

type Props = {
  days: WeekStripDay[];
  loggedCount: number;
  onSelectDay?: (dateISO: string) => void;
};

export function WeekStrip({ days, loggedCount, onSelectDay }: Props) {
  const total = days.filter((d) => d.status !== 'future').length || days.length;

  return (
    <View
      style={styles.wrap}
      accessibilityRole="summary"
      accessibilityLabel={`Semana: ${loggedCount} de ${total} dias com registo`}
    >
      <View style={styles.header}>
        <Text style={typography.label}>Semana</Text>
        <Text style={typography.caption}>
          {loggedCount} de {total} registados
        </Text>
      </View>
      <View style={styles.row}>
        {days.map((day) => {
          const ratio =
            day.status === 'logged' && day.targetCalories > 0 && day.actualCalories != null
              ? Math.min(day.actualCalories / day.targetCalories, 1)
              : 0;
          const empty = day.status !== 'logged';
          return (
            <Pressable
              key={day.dateISO}
              style={styles.day}
              disabled={!onSelectDay || day.status === 'future'}
              onPress={() => onSelectDay?.(day.dateISO)}
              accessibilityRole="button"
              accessibilityLabel={`${day.label}: ${
                day.status === 'logged'
                  ? `${Math.round(day.actualCalories ?? 0)} de ${day.targetCalories} kcal`
                  : day.status === 'future'
                    ? 'dia futuro'
                    : 'sem registo'
              }`}
            >
              <Text style={styles.dayLabel}>{day.label}</Text>
              <View style={[styles.barTrack, empty && styles.barTrackEmpty]}>
                {!empty ? (
                  <View style={[styles.barFill, { height: `${Math.max(ratio * 100, 8)}%` }]} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'flex-end',
    minHeight: 72,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
  },
  dayLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: colors.textMuted,
  },
  barTrack: {
    width: '70%',
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.track,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barTrackEmpty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: 'transparent',
  },
  barFill: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
  },
});
