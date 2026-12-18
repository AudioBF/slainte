import { StyleSheet, Text, View } from 'react-native';
import { AiBadge } from '../../components/AiBadge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { SLOT_LABELS } from '../../constants/meals';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { DiaryTimelineItem } from './selectDiaryTimeline';

type Props = {
  item: DiaryTimelineItem;
  onOpenLogged?: (mealId: string) => void;
  onRegisterPlanned?: (plannedId: string) => void;
  onPhotographPlanned?: (plannedId: string) => void;
  onManualPlanned?: (plannedId: string) => void;
  onOpenRecipe?: (plannedId: string) => void;
  showManual?: boolean;
};

export function MealTimelineItem({
  item,
  onOpenLogged,
  onRegisterPlanned,
  onPhotographPlanned,
  onManualPlanned,
  onOpenRecipe,
  showManual,
}: Props) {
  if (item.kind === 'logged') {
    const { meal, calories, fromPhoto } = item;
    return (
      <Card style={styles.logged}>
        <Text style={styles.meta}>
          {SLOT_LABELS[meal.slot]} · {fromPhoto ? 'por foto' : meal.fromPlan ? 'do plano' : 'manual'}
        </Text>
        <Text style={typography.subtitle}>{meal.name}</Text>
        <View style={styles.row}>
          <Text style={typography.caption}>{Math.round(calories)} kcal · consumido</Text>
          {fromPhoto ? <AiBadge compact /> : null}
        </View>
        {onOpenLogged ? (
          <Button
            label="Ver / editar"
            variant="outline"
            onPress={() => onOpenLogged(meal.id)}
            style={styles.action}
          />
        ) : null}
      </Card>
    );
  }

  const { meal, canRegister } = item;
  return (
    <Card style={styles.planned}>
      <Text style={styles.meta}>
        {meal.time} · {SLOT_LABELS[meal.slot]} · planejado
      </Text>
      <Text style={typography.subtitle}>{meal.name}</Text>
      <Text style={typography.caption}>~{Math.round(meal.calories)} kcal (não somado)</Text>
      <View style={styles.actions}>
        <Button
          label="Registrar"
          variant="outline"
          disabled={!canRegister}
          onPress={() => onRegisterPlanned?.(meal.id)}
          style={styles.btn}
        />
        <Button
          label="Fotografar"
          variant="secondary"
          disabled={!canRegister}
          onPress={() => onPhotographPlanned?.(meal.id)}
          style={styles.btn}
        />
        {showManual ? (
          <Button
            label="Manual"
            variant="outline"
            disabled={!canRegister}
            onPress={() => onManualPlanned?.(meal.id)}
            style={styles.btn}
          />
        ) : null}
        {onOpenRecipe ? (
          <Button
            label="Receita"
            variant="outline"
            onPress={() => onOpenRecipe(meal.id)}
            style={styles.btn}
          />
        ) : null}
      </View>
      {!canRegister ? (
        <Text style={styles.hint}>Registo do plano só no dia civil de hoje.</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  logged: {
    backgroundColor: colors.surface,
  },
  planned: {
    backgroundColor: colors.cream,
    borderStyle: 'dashed',
  },
  meta: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.orange,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  btn: {
    flexGrow: 1,
    flexBasis: '40%',
    paddingVertical: 10,
  },
  action: {
    marginTop: spacing.md,
    alignSelf: 'stretch',
    paddingVertical: 10,
  },
  hint: {
    ...typography.caption,
    marginTop: spacing.sm,
    color: colors.textMuted,
  },
});
