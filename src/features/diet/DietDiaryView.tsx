import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Section } from '../../components/Section';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { MacroGoals, MacroTotals } from '../../types';
import { MealTimelineItem } from './MealTimelineItem';
import type { DiaryTimeline } from './selectDiaryTimeline';

type Props = {
  timeline: DiaryTimeline;
  actual: MacroTotals;
  planned: MacroTotals;
  target: MacroGoals;
  targetLabel?: string | null;
  showManual?: boolean;
  onOpenLogged: (mealId: string) => void;
  onRegisterPlanned: (plannedId: string) => void;
  onPhotographPlanned: (plannedId: string) => void;
  onManualPlanned?: (plannedId: string) => void;
  onOpenRecipe?: (plannedId: string) => void;
  onAddMeal: () => void;
  onAddManual?: () => void;
};

export function DietDiaryView({
  timeline,
  actual,
  planned,
  target,
  targetLabel,
  showManual,
  onOpenLogged,
  onRegisterPlanned,
  onPhotographPlanned,
  onManualPlanned,
  onOpenRecipe,
  onAddMeal,
  onAddManual,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Card>
        {targetLabel ? <Text style={styles.targetLabel}>{targetLabel}</Text> : null}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCell}>
            <Text style={typography.caption}>Consumido</Text>
            <Text style={styles.summaryValue}>{Math.round(actual.calories)}</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={typography.caption}>Planejado</Text>
            <Text style={styles.summaryValue}>{Math.round(planned.calories)}</Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={typography.caption}>Meta</Text>
            <Text style={styles.summaryValue}>{Math.round(target.calories)}</Text>
          </View>
        </View>
        <Text style={typography.caption}>
          Consumido e planejado são totais separados — o plano nunca entra no consumido
          automaticamente.
        </Text>
      </Card>

      <Section title="Linha do dia" subtitle="Registado e ainda planejado" />
      {timeline.note ? <Text style={styles.note}>{timeline.note}</Text> : null}

      {timeline.items.length === 0 ? (
        <Card>
          <Text style={typography.body}>Nada registado nem planejado para este dia.</Text>
        </Card>
      ) : (
        timeline.items.map((item) => (
          <MealTimelineItem
            key={item.id}
            item={item}
            showManual={showManual}
            onOpenLogged={onOpenLogged}
            onRegisterPlanned={onRegisterPlanned}
            onPhotographPlanned={onPhotographPlanned}
            onManualPlanned={onManualPlanned}
            onOpenRecipe={onOpenRecipe}
          />
        ))
      )}

      <View style={styles.addRow}>
        <Button label="+ Registrar refeição (foto)" onPress={onAddMeal} style={styles.addBtn} />
        {showManual && onAddManual ? (
          <Button
            label="+ Registo manual"
            variant="outline"
            onPress={onAddManual}
            style={styles.addBtn}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  targetLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  summaryCell: {
    flex: 1,
    gap: 2,
  },
  summaryValue: {
    fontFamily: 'Fraunces_700Bold',
    fontSize: 22,
    color: colors.text,
  },
  note: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  addRow: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  addBtn: {
    alignSelf: 'stretch',
  },
});
