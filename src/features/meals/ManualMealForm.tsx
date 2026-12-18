import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ChipGroup } from '../../components/ChipGroup';
import { InputField } from '../../components/InputField';
import { MEAL_SLOTS, SLOT_SHORT } from '../../constants/meals';
import {
  getAccountSessionContext,
  isAccountSessionReady,
} from '../auth';
import { validateMacroCalorieConsistency } from '../../domain/nutrition-targets';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import type { MealSlot } from '../../types';
import { parseManualMealInput } from './parseManualMealInput';
import type { ParsedManualMeal } from './parseManualMealInput';

const SLOT_OPTIONS = MEAL_SLOTS.map((s) => ({
  value: s,
  label: SLOT_SHORT[s],
}));

type Props = {
  date: string;
  initialSlot?: MealSlot;
  initialName?: string;
  plannedMealId?: string;
  submitting?: boolean;
  onSubmit: (value: ParsedManualMeal & { plannedMealId?: string }) => Promise<void> | void;
};

export function ManualMealForm({
  date,
  initialSlot = 'lunch',
  initialName = '',
  plannedMealId,
  submitting = false,
  onSubmit,
}: Props) {
  const [name, setName] = useState(initialName);
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [consistencyHint, setConsistencyHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submitLock = useRef(false);
  const epochAtOpen = useRef(getAccountSessionContext().epoch);

  async function handleSave() {
    if (submitLock.current || busy || submitting) return;

    if (!isAccountSessionReady()) {
      setErrors({ form: 'Sessão ainda a carregar. Tente novamente.' });
      return;
    }
    const ctx = getAccountSessionContext();
    if (ctx.epoch !== epochAtOpen.current) {
      setErrors({ form: 'A conta mudou durante o registo. Feche e abra de novo.' });
      return;
    }

    const parsed = parseManualMealInput({
      name,
      calories,
      protein,
      carbs,
      fat,
      weightGrams,
      slot,
      date,
    });

    if (!parsed.ok) {
      setErrors(parsed.errors as Record<string, string>);
      setConsistencyHint(null);
      return;
    }

    const consistency = validateMacroCalorieConsistency({
      targetCalories: parsed.value.calories,
      proteinGrams: parsed.value.protein,
      carbsGrams: parsed.value.carbs,
      fatGrams: parsed.value.fat,
    });
    if (!consistency.isConsistent && consistency.status !== 'invalid_input') {
      setConsistencyHint(
        `Macros e calorias diferem cerca de ${Math.round(consistency.absoluteDifferenceKcal)} kcal (não bloqueia o registo).`,
      );
    } else {
      setConsistencyHint(null);
    }

    setErrors({});
    submitLock.current = true;
    setBusy(true);
    try {
      await onSubmit({
        ...parsed.value,
        plannedMealId,
      });
      // Keep lock after success to prevent double-submit while navigating away.
    } catch {
      submitLock.current = false;
      throw new Error('manual_meal_submit_failed');
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || submitting;

  return (
    <View style={styles.wrap}>
      <Card>
        <Text style={typography.caption}>Data: {date}</Text>
        <ChipGroup
          options={SLOT_OPTIONS}
          value={slot}
          onChange={(v) => setSlot(v as MealSlot)}
        />
        <InputField
          label="Nome"
          value={name}
          onChangeText={setName}
          placeholder="Ex: Iogurte com granola"
          accessibilityLabel="Nome da refeição"
        />
        {errors.name ? <Text style={styles.error}>{errors.name}</Text> : null}

        <InputField
          label="Calorias (kcal)"
          value={calories}
          onChangeText={setCalories}
          keyboardType="decimal-pad"
          placeholder=""
          accessibilityLabel="Calorias"
        />
        {errors.calories ? <Text style={styles.error}>{errors.calories}</Text> : null}

        <InputField
          label="Proteína (g)"
          value={protein}
          onChangeText={setProtein}
          keyboardType="decimal-pad"
          placeholder=""
          accessibilityLabel="Proteína em gramas"
        />
        {errors.protein ? <Text style={styles.error}>{errors.protein}</Text> : null}

        <InputField
          label="Carboidratos (g)"
          value={carbs}
          onChangeText={setCarbs}
          keyboardType="decimal-pad"
          placeholder=""
          accessibilityLabel="Carboidratos em gramas"
        />
        {errors.carbs ? <Text style={styles.error}>{errors.carbs}</Text> : null}

        <InputField
          label="Gordura (g)"
          value={fat}
          onChangeText={setFat}
          keyboardType="decimal-pad"
          placeholder=""
          accessibilityLabel="Gordura em gramas"
        />
        {errors.fat ? <Text style={styles.error}>{errors.fat}</Text> : null}

        <InputField
          label="Quantidade (g) — opcional"
          value={weightGrams}
          onChangeText={setWeightGrams}
          keyboardType="decimal-pad"
          placeholder=""
          accessibilityLabel="Quantidade em gramas"
        />
        {errors.weightGrams ? <Text style={styles.error}>{errors.weightGrams}</Text> : null}

        {consistencyHint ? <Text style={styles.hint}>{consistencyHint}</Text> : null}
        {errors.form ? <Text style={styles.error}>{errors.form}</Text> : null}

        <Button
          label={disabled ? 'A guardar…' : 'Guardar refeição'}
          onPress={handleSave}
          disabled={disabled}
          style={{ marginTop: spacing.lg }}
        />
      </Card>
      <Text style={[typography.caption, styles.footnote]}>
        Campos começam vazios — valores zero só contam se você digitar 0. Sem pedido à IA.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  error: {
    ...typography.caption,
    color: colors.danger,
    marginTop: spacing.xs,
  },
  hint: {
    ...typography.caption,
    color: colors.warning,
    marginTop: spacing.sm,
  },
  footnote: {
    paddingHorizontal: spacing.xs,
  },
});
