import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/tokens';
import { typography } from '../theme/typography';

type Props = {
  current: number;
  total: number;
  label?: string;
};

export function ProgressBar({ current, total, label }: Props) {
  const safeTotal = total > 0 ? total : 0;
  const ratio = safeTotal > 0 ? Math.min(current / safeTotal, 1) : 0;
  const a11yLabel = label
    ? `${label}: ${current} de ${safeTotal}`
    : `${current} de ${safeTotal}`;

  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel={a11yLabel}
      accessibilityValue={{
        min: 0,
        max: safeTotal || 100,
        now: Math.min(current, safeTotal || current),
        text: a11yLabel,
      }}
    >
      {label ? (
        <View style={styles.labelRow} importantForAccessibility="no">
          <Text style={typography.caption}>{label}</Text>
          <Text style={[styles.count, typography.numeric]}>
            {current}/{safeTotal}
          </Text>
        </View>
      ) : null}
      <View style={styles.track} importantForAccessibility="no-hide-descendants">
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  count: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.primary,
  },
  track: {
    height: 8,
    backgroundColor: colors.track,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
  },
});
