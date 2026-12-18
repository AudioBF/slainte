import { StyleSheet, Text, View } from 'react-native';
import { CalorieRing } from '../../components/CalorieRing';
import { Card } from '../../components/Card';
import { MacroBar } from '../../components/MacroBar';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { MacroGoals, MacroTotals } from '../../types';
import { selectRemainingNutrition } from './remainingNutrition';

type Props = {
  actual: MacroTotals;
  target: MacroGoals;
  dayTypeLabel?: string | null;
};

export function EnergyCard({ actual, target, dayTypeLabel }: Props) {
  const remaining = selectRemainingNutrition(actual, target);

  return (
    <Card>
      <View style={styles.header}>
        <Text style={typography.label}>Energia</Text>
        {dayTypeLabel ? (
          <Text style={styles.dayType} accessibilityLabel={dayTypeLabel}>
            {dayTypeLabel}
          </Text>
        ) : null}
      </View>
      <View style={styles.energyRow}>
        <CalorieRing current={actual.calories} goal={target.calories} size={112} />
        <View style={styles.remainingBlock}>
          <Text style={styles.remainingValue} accessibilityRole="text">
            {remaining.hasTarget
              ? remaining.caloriesOver > 0
                ? `+${remaining.caloriesOver}`
                : String(remaining.calories)
              : '—'}
          </Text>
          <Text style={typography.caption}>{remaining.caloriesLabel}</Text>
          <Text style={styles.consumedHint}>
            Consumido {Math.round(actual.calories)}
            {remaining.hasTarget ? ` / ${Math.round(target.calories)} kcal` : ' kcal'}
          </Text>
        </View>
      </View>
      <View style={styles.macros}>
        <MacroBar
          label="Proteína"
          current={actual.protein}
          goal={target.protein}
          color={colors.protein}
        />
        <MacroBar
          label="Carboidrato"
          current={actual.carbs}
          goal={target.carbs}
          color={colors.carbs}
        />
        <MacroBar label="Gordura" current={actual.fat} goal={target.fat} color={colors.fat} />
        <Text style={typography.caption}>
          Restam P {remaining.protein}g · C {remaining.carbs}g · G {remaining.fat}g
        </Text>
        <Text style={typography.caption}>Valores somam apenas o que você registrou.</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  dayType: {
    ...typography.caption,
    color: colors.textMuted,
    flexShrink: 1,
    textAlign: 'right',
  },
  energyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.md,
  },
  remainingBlock: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  remainingValue: {
    fontFamily: 'Fraunces_700Bold',
    fontSize: 30,
    color: colors.text,
  },
  consumedHint: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  macros: {
    marginTop: spacing.sm,
  },
});
