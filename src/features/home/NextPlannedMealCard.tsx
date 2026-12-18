import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { SLOT_EMOJI, SLOT_LABELS } from '../../constants/meals';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { PlannedMeal } from '../../types';

type Props = {
  meal: PlannedMeal;
  onRegister: (meal: PlannedMeal) => void;
  onPhotograph: (meal: PlannedMeal) => void;
  onManual?: (meal: PlannedMeal) => void;
};

export function NextPlannedMealCard({ meal, onRegister, onPhotograph, onManual }: Props) {
  return (
    <Card style={styles.card}>
      <Text style={styles.eyebrow}>
        Próxima do cardápio · {meal.time}
      </Text>
      <View style={styles.row}>
        <Text style={styles.icon}>{SLOT_EMOJI[meal.slot]}</Text>
        <View style={styles.body}>
          <Text style={typography.caption}>
            {SLOT_LABELS[meal.slot]} · planejado
          </Text>
          <Text style={typography.subtitle} numberOfLines={2}>
            {meal.name}
          </Text>
          <Text style={typography.caption}>~{Math.round(meal.calories)} kcal (não somado)</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          label="Registrar"
          onPress={() => onRegister(meal)}
          variant="outline"
          style={styles.btn}
        />
        <Button
          label="Fotografar"
          onPress={() => onPhotograph(meal)}
          variant="secondary"
          style={styles.btn}
        />
        {onManual ? (
          <Button label="Manual" onPress={() => onManual(meal)} variant="outline" style={styles.btn} />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cream,
  },
  eyebrow: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.orange,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  icon: {
    fontSize: 22,
    lineHeight: 28,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  btn: {
    flexGrow: 1,
    flexBasis: '30%',
    paddingVertical: 10,
  },
});
