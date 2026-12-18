import { ReactNode } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { elevation, radius, spacing } from '../theme/tokens';

type Props = {
  children: ReactNode;
  style?: ViewStyle;
  /** No outer margin — for nested use inside Section */
  flat?: boolean;
  /** Outlined “planned” treatment — never counts as consumed. */
  variant?: 'default' | 'planned';
};

export function Card({ children, style, flat, variant = 'default' }: Props) {
  return (
    <View
      style={[
        styles.card,
        variant === 'planned' && styles.planned,
        flat && styles.flat,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...elevation.card,
  },
  planned: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    shadowOpacity: 0,
    elevation: 0,
  },
  flat: {
    marginBottom: 0,
  },
});
