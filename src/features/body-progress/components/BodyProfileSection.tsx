import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { InputField } from '../../../components/InputField';
import { Section } from '../../../components/Section';
import { useToast } from '../../../components/ToastProvider';
import {
  deriveCurrentWeight,
  parseOptionalNumber,
  validateBodyProfile,
  type TargetDirection,
} from '../../../domain/body-progress';
import {
  captureAccountSyncContext,
  isAccountSyncContextValid,
  useAuth,
} from '../../auth';
import { pushBodyProfile } from '../../../services/supabase/bodyProgress';
import { useAppStore } from '../../../store/useAppStore';
import { colors } from '../../../theme/colors';
import { radius, spacing } from '../../../theme/tokens';
import { formatKg, TARGET_DIRECTION_OPTIONS } from '../format';

export function BodyProfileSection() {
  const router = useRouter();
  const { showToast } = useToast();
  const bodyProfile = useAppStore((s) => s.bodyProfile);
  const entries = useAppStore((s) => s.bodyProgressEntries);
  const setBodyProfile = useAppStore((s) => s.setBodyProfile);
  const setSyncStatus = useAppStore((s) => s.setBodyProgressSyncStatus);
  const setLastSyncedAt = useAppStore((s) => s.setBodyProgressLastSyncedAt);
  const { user, isSignedIn, configured } = useAuth();

  const [height, setHeight] = useState(
    bodyProfile.heightCm != null ? String(bodyProfile.heightCm) : '',
  );
  const [target, setTarget] = useState(
    bodyProfile.targetWeightKg != null ? String(bodyProfile.targetWeightKg) : '',
  );
  const [direction, setDirection] = useState<TargetDirection>(bodyProfile.targetDirection);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setHeight(bodyProfile.heightCm != null ? String(bodyProfile.heightCm) : '');
    setTarget(bodyProfile.targetWeightKg != null ? String(bodyProfile.targetWeightKg) : '');
    setDirection(bodyProfile.targetDirection);
  }, [bodyProfile.heightCm, bodyProfile.targetWeightKg, bodyProfile.targetDirection]);

  const current = deriveCurrentWeight(entries);

  async function handleSave() {
    const heightCm = height.trim() ? parseOptionalNumber(height) : null;
    const targetWeightKg = target.trim() ? parseOptionalNumber(target) : null;
    if (heightCm != null && Number.isNaN(heightCm)) {
      showToast('Altura inválida.', 'error');
      return;
    }
    if (targetWeightKg != null && Number.isNaN(targetWeightKg)) {
      showToast('Peso-alvo inválido.', 'error');
      return;
    }
    const next = { heightCm, targetWeightKg, targetDirection: direction };
    const valid = validateBodyProfile(next);
    if (!valid.ok) {
      showToast(valid.issues[0]?.message ?? 'Dados inválidos.', 'error');
      return;
    }
    setBodyProfile(next);
    const userId = isSignedIn && user?.id ? user.id : null;
    if (!configured || !userId) {
      showToast('Perfil corporal guardado neste dispositivo.', 'success');
      return;
    }
    const syncCtx = captureAccountSyncContext(userId);
    if (!syncCtx) {
      showToast('Sessão inválida para sincronizar.', 'error');
      return;
    }
    setBusy(true);
    setSyncStatus('syncing');
    const result = await pushBodyProfile(userId, next);
    setBusy(false);
    if (!isAccountSyncContextValid(syncCtx)) {
      return;
    }
    if (!result.ok) {
      setSyncStatus('error');
      showToast(result.error, 'error');
      return;
    }
    setSyncStatus('ok');
    setLastSyncedAt(result.updatedAt);
    showToast('Evolução corporal atualizada.', 'success');
  }

  return (
    <View accessibilityLabel="Seção evolução corporal">
    <Section title="Evolução corporal" subtitle="Altura e objetivo. O peso atual vem dos registros.">
      <Card flat style={styles.card}>
        <InputField
          label="Altura (cm)"
          value={height}
          onChangeText={setHeight}
          keyboardType="decimal-pad"
          accessibilityLabel="Altura em centímetros"
        />
        <InputField
          label="Peso-alvo (kg, opcional)"
          value={target}
          onChangeText={setTarget}
          keyboardType="decimal-pad"
          accessibilityLabel="Peso alvo em quilogramas"
        />
        <Text style={styles.label}>Direção</Text>
        {TARGET_DIRECTION_OPTIONS.map((option) => {
          const active = direction === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setDirection(option.value)}
              style={[styles.option, active && styles.optionActive]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={option.label}
            >
              <View style={styles.optionText}>
                <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                  {option.label}
                </Text>
                <Text style={[styles.optionDesc, active && styles.optionDescActive]}>
                  {option.description}
                </Text>
              </View>
            </Pressable>
          );
        })}
        <Text style={styles.current} accessibilityLabel="Peso atual derivado">
          Peso atual: {formatKg(current)}
        </Text>
        <Button
          label="Salvar evolução corporal"
          onPress={() => void handleSave()}
          disabled={busy}
          style={styles.save}
        />
      </Card>
      <Pressable
        onPress={() => router.push('/progress')}
        style={styles.link}
        accessibilityRole="button"
        accessibilityLabel="Ver progresso"
      >
        <View style={styles.linkTextWrap}>
          <Text style={styles.linkTitle}>Ver progresso</Text>
          <Text style={styles.linkBody}>Histórico, gráfico e novos registros.</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
    </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingBottom: spacing.md,
  },
  label: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  option: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cream,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  optionText: {
    gap: 2,
  },
  optionLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.text,
  },
  optionLabelActive: {
    color: colors.white,
  },
  optionDesc: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.textMuted,
  },
  optionDescActive: {
    color: colors.textOnDark,
  },
  current: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  save: {
    marginTop: spacing.md,
  },
  link: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
  },
  linkTextWrap: {
    flex: 1,
    gap: 2,
  },
  linkTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
    color: colors.forest,
  },
  linkBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.textMuted,
  },
  chevron: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 22,
    color: colors.textMuted,
  },
});
