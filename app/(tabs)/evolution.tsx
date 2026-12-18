import { Redirect, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../src/components/Card';
import { EmptyState } from '../../src/components/EmptyState';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Section } from '../../src/components/Section';
import { TrendChart } from '../../src/components/TrendChart';
import { selectWeekCalorieTrend } from '../../src/store/selectors';
import { useAppStore } from '../../src/store/useAppStore';
import { env } from '../../src/lib/env';
import { colors } from '../../src/theme/colors';
import { spacing } from '../../src/theme/tokens';
import { typography } from '../../src/theme/typography';

/**
 * Evolução tab — R1.2 navigation shell.
 * Shows real nutrition aggregates only. Body Progress and Treino are honest
 * availability states (no fabricated measurements or training results).
 */
export default function EvolutionTab() {
  const router = useRouter();
  const loggedMeals = useAppStore((s) => s.loggedMeals);
  const dailyGoals = useAppStore((s) => s.profile.dailyGoals);

  const weekTrend = useMemo(() => selectWeekCalorieTrend(loggedMeals), [loggedMeals]);
  const hasNutritionData = weekTrend.some((v) => v > 0);

  if (!env.useFitnessNav) {
    return <Redirect href="/" />;
  }

  return (
    <Screen>
      <ScreenHeader title="Evolução" subtitle="Nutrição · Corpo · Treino" />

      <Section
        title="Nutrição"
        subtitle="Calorias dos últimos 7 dias. Metas atuais aplicadas a dias passados (aproximação)."
      >
        {hasNutritionData ? (
          <Card>
            <TrendChart data={weekTrend} goal={dailyGoals.calories} />
          </Card>
        ) : (
          <Card>
            <EmptyState
              title="Sem registros ainda"
              message="Registre refeições em Hoje ou Dieta para ver a tendência nutricional."
              actionLabel="Ir para Hoje"
              onAction={() => router.push('/')}
            />
          </Card>
        )}
      </Section>

      <Section title="Corpo" subtitle="Evolução corporal">
        <Card>
          {env.useBodyProgress ? (
            <View style={styles.avail}>
              <Text style={typography.subtitle}>Registos de peso</Text>
              <Text style={[typography.body, styles.availBody]}>
                Abra o histórico corporal para ver e editar medições reais.
              </Text>
              <Pressable
                onPress={() => router.push('/progress')}
                accessibilityRole="button"
                accessibilityLabel="Abrir evolução corporal"
                style={styles.link}
              >
                <Text style={styles.linkText}>Abrir evolução corporal</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.avail}>
              <Text style={typography.subtitle}>Ainda não disponível</Text>
              <Text style={[typography.body, styles.availBody]}>
                A evolução corporal permanece desligada até a ativação aprovada do Body Progress.
                Nenhum dado fabricado é mostrado aqui.
              </Text>
            </View>
          )}
        </Card>
      </Section>

      <Section title="Treino" subtitle="Performance">
        <Card>
          <View style={styles.avail}>
            <Text style={typography.subtitle}>Ainda não disponível</Text>
            <Text style={[typography.body, styles.availBody]}>
              Treino e métricas de performance chegam com o Workout Engine. Nada é inventado nesta
              tela.
            </Text>
          </View>
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avail: {
    gap: spacing.sm,
  },
  availBody: {
    color: colors.textMuted,
  },
  link: {
    marginTop: spacing.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.accent,
  },
});
