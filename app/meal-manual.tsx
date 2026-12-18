import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '../src/components/Screen';
import { ScreenHeader } from '../src/components/ScreenHeader';
import { useToast } from '../src/components/ToastProvider';
import { isMealSlot } from '../src/constants/meals';
import { ManualMealForm } from '../src/features/meals/ManualMealForm';
import { hapticSuccess } from '../src/lib/haptics';
import { env } from '../src/lib/env';
import { selectHomeTodayISO } from '../src/store/selectors/dayTargets';
import { useAppStore } from '../src/store/useAppStore';
import type { MealSlot } from '../src/types';

export default function MealManualScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{
    slot?: string;
    name?: string;
    plannedId?: string;
    date?: string;
  }>();
  const logManualMeal = useAppStore((s) => s.logManualMeal);

  const today = useMemo(() => selectHomeTodayISO(env.useDayTargets), []);
  const date =
    typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today;
  const slot: MealSlot = isMealSlot(params.slot) ? params.slot : 'lunch';
  const initialName = typeof params.name === 'string' ? params.name : '';
  const plannedId = typeof params.plannedId === 'string' ? params.plannedId : undefined;

  if (!env.useManualMealEntry) {
    return (
      <Screen>
        <ScreenHeader
          title="Registo manual"
          subtitle="Desativado"
          onBack={() => router.back()}
          backLabel="Voltar"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title="Registo manual"
        subtitle="Nome e valores que você informar — sem IA"
        onBack={() => {
          if (typeof router.canGoBack === 'function' && router.canGoBack()) {
            router.back();
            return;
          }
          router.replace('/(tabs)');
        }}
        backLabel="Voltar"
      />
      <View style={styles.body}>
        <ManualMealForm
          date={date}
          initialSlot={slot}
          initialName={initialName}
          plannedMealId={plannedId}
          onSubmit={(value) => {
            const result = logManualMeal(value);
            if (!result.ok) {
              if (result.reason === 'duplicate_planned') {
                showToast('Esta refeição do plano já foi registada', 'error');
              } else {
                showToast('Não foi possível guardar', 'error');
              }
              throw new Error(result.reason);
            }
            hapticSuccess();
            showToast('Refeição registada');
            router.replace('/(tabs)');
          }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
});
