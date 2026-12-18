import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/tokens';
import { typography } from '../theme/typography';

type Props = {
  label: string;
  current: number;
  goal: number;
  color: string;
  unit?: string;
};

export function MacroBar({ label, current, goal, color, unit = 'g' }: Props) {
  const safeGoal = goal > 0 ? goal : 0;
  const progress = safeGoal > 0 ? Math.min(current / safeGoal, 1) : 0;
  const currentRounded = Math.round(current);
  const a11yLabel = `${label}: ${currentRounded} de ${safeGoal} ${unit}`;

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityLabel={a11yLabel}
      accessibilityValue={{
        min: 0,
        max: safeGoal || 100,
        now: Math.min(currentRounded, safeGoal || currentRounded),
        text: a11yLabel,
      }}
    >
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.values, typography.numeric]}>
          {currentRounded}/{safeGoal}
          {unit}
        </Text>
      </View>
      <View style={styles.track} importantForAccessibility="no-hide-descendants">
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm - 2,
  },
  label: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text,
  },
  values: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.textMuted,
  },
  track: {
    height: 8,
    backgroundColor: colors.track,
    borderRadius: radius.sm / 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.sm / 2,
  },
});
