import { Redirect, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { env } from '../../src/lib/env';
import { colors } from '../../src/theme/colors';
import { spacing } from '../../src/theme/tokens';
import { typography } from '../../src/theme/typography';

/**
 * Treino route — registered for deep-link safety.
 * Owner decision: hidden from the tab bar until real workout functionality exists.
 * Flag OFF: redirect home. Flag ON: honest unavailable landing (no fabricated data).
 */
export default function TrainingTab() {
  const router = useRouter();

  if (!env.useFitnessNav) {
    return <Redirect href="/" />;
  }

  return (
    <Screen>
      <ScreenHeader title="Treino" subtitle="Workout Engine" />
      <Card>
        <View style={styles.body}>
          <Text style={typography.subtitle}>Treino ainda não disponível</Text>
          <Text style={[typography.body, styles.message]}>
            Esta área abre quando programas, biblioteca e treino ao vivo estiverem prontos. Nenhum
            treino de exemplo ou métrica fictícia é exibido.
          </Text>
          <Button label="Voltar para Hoje" onPress={() => router.replace('/')} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: spacing.md,
  },
  message: {
    color: colors.textMuted,
  },
});
