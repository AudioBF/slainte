import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { ScreenHeader } from '../src/components/ScreenHeader';
import { Section } from '../src/components/Section';
import { useToast } from '../src/components/ToastProvider';
import {
  computeHeaderMetrics,
  computeMovingAverage,
  computeTrendDirection,
  computeWeeklyAverage,
  computeWeeklyChange,
  computeWeightDelta,
  createEmptyBodyProfile,
  defaultDublinDateISO,
  findEntryByDateISO,
  hasSufficientTrendSample,
  sortEntriesAscending,
  wouldViolateUniqueDate,
  type BodyProgressEntry,
} from '../src/domain/body-progress';
import { BodyEntryFormModal } from '../src/features/body-progress/components/BodyEntryFormModal';
import { TrendChartNumeric } from '../src/features/body-progress/components/TrendChartNumeric';
import { formatCivilDate, formatCm, formatDeltaKg, formatKg } from '../src/features/body-progress/format';
import { ConfirmSheet } from '../src/features/schedule/components/ConfirmSheet';
import {
  captureAccountSyncContext,
  isAccountSyncContextValid,
  useAuth,
} from '../src/features/auth';
import { bodyProgressOffHref, profileEntryHref } from '../src/features/navigation';
import { env } from '../src/lib/env';
import { createUuid } from '../src/lib/id';
import { deleteBodyProgressEntry, upsertBodyProgressEntry } from '../src/services/supabase/bodyProgress';
import { useAppStore } from '../src/store/useAppStore';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/tokens';
import { typography } from '../src/theme/typography';

const TREND_COPY: Record<string, string> = {
  up: 'Tendência de subida.',
  down: 'Tendência de descida.',
  flat: 'Tendência estável.',
  insufficient: 'Mais registros são necessários para calcular tendência.',
};

export default function ProgressScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const entries = useAppStore((s) => s.bodyProgressEntries);
  const bodyProfile = useAppStore((s) => s.bodyProfile) ?? createEmptyBodyProfile();
  const { user, isSignedIn, configured } = useAuth();
  const addEntry = useAppStore((s) => s.addBodyProgressEntry);
  const updateEntry = useAppStore((s) => s.updateBodyProgressEntry);
  const removeEntry = useAppStore((s) => s.removeBodyProgressEntry);
  const setSyncStatus = useAppStore((s) => s.setBodyProgressSyncStatus);
  const setLastSyncedAt = useAppStore((s) => s.setBodyProgressLastSyncedAt);

  const cloudUserId = isSignedIn && user?.id ? user.id : null;
  const canCloud = Boolean(configured && cloudUserId);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BodyProgressEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BodyProgressEntry | null>(null);
  const [duplicate, setDuplicate] = useState<BodyProgressEntry | null>(null);

  const ordered = useMemo(() => sortEntriesAscending(entries), [entries]);
  const listDesc = useMemo(() => [...ordered].reverse(), [ordered]);
  const metrics = useMemo(
    () => computeHeaderMetrics(entries, bodyProfile.targetWeightKg),
    [entries, bodyProfile.targetWeightKg],
  );
  const trend = computeTrendDirection(entries);
  const weeklyAvg = hasSufficientTrendSample(entries) ? computeWeeklyAverage(entries) : null;
  const weeklyChange = hasSufficientTrendSample(entries) ? computeWeeklyChange(entries) : null;
  const chartPoints = ordered.map((e) => ({ dateISO: e.dateISO, value: e.weightKg }));
  const moving = hasSufficientTrendSample(entries)
    ? computeMovingAverage(ordered, 7)
    : null;

  if (!env.useBodyProgress) {
    return <Redirect href={bodyProgressOffHref(env.useFitnessNav)} />;
  }

  function handleBack() {
    if (typeof router.canGoBack === 'function' && router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(profileEntryHref(env.useFitnessNav));
  }

  async function persistEntry(entry: BodyProgressEntry, mode: 'add' | 'update') {
    if (mode === 'add') {
      const local = addEntry(entry);
      if (!local.ok) {
        setDuplicate(local.existing);
        return false;
      }
    } else {
      updateEntry(entry);
    }
    if (!canCloud || !cloudUserId) {
      showToast('Registro guardado neste dispositivo.', 'success');
      return true;
    }
    const syncCtx = captureAccountSyncContext(cloudUserId);
    if (!syncCtx) {
      showToast('Sessão inválida para sincronizar.', 'error');
      return true;
    }
    setBusy(true);
    setSyncStatus('syncing');
    const result = await upsertBodyProgressEntry(cloudUserId, entry);
    setBusy(false);
    if (!isAccountSyncContextValid(syncCtx)) {
      return true;
    }
    if (!result.ok) {
      setSyncStatus('error');
      showToast(result.error, 'error');
      return true;
    }
    updateEntry(result.entry);
    setSyncStatus('ok');
    setLastSyncedAt(new Date().toISOString());
    showToast('Registro sincronizado.', 'success');
    return true;
  }

  async function handleSubmit(input: {
    dateISO: string;
    weightKg: number;
    waistCm: number | null;
    notes: string | null;
  }) {
    if (!editing && wouldViolateUniqueDate(entries, input.dateISO)) {
      const existing = findEntryByDateISO(entries, input.dateISO);
      setFormOpen(false);
      setDuplicate(existing);
      return;
    }
    const now = new Date().toISOString();
    if (editing) {
      if (wouldViolateUniqueDate(entries, input.dateISO, editing.id)) {
        showToast('Já existe um registro nesta data.', 'error');
        return;
      }
      const next: BodyProgressEntry = {
        ...editing,
        ...input,
        userId: canCloud && cloudUserId ? cloudUserId : editing.userId,
        updatedAt: now,
      };
      const ok = await persistEntry(next, 'update');
      if (ok) {
        setFormOpen(false);
        setEditing(null);
      }
      return;
    }
    const created: BodyProgressEntry = {
      id: createUuid(),
      userId: canCloud && cloudUserId ? cloudUserId : 'local-user',
      dateISO: input.dateISO,
      weightKg: input.weightKg,
      waistCm: input.waistCm,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };
    const ok = await persistEntry(created, 'add');
    if (ok) {
      setFormOpen(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    removeEntry(id);
    setDeleteTarget(null);
    if (!canCloud || !cloudUserId) {
      showToast('Registro removido.', 'success');
      return;
    }
    const syncCtx = captureAccountSyncContext(cloudUserId);
    if (!syncCtx) {
      showToast('Sessão inválida para sincronizar.', 'error');
      return;
    }
    setBusy(true);
    setSyncStatus('syncing');
    const result = await deleteBodyProgressEntry(cloudUserId, id);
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
    showToast('Registro apagado.', 'success');
  }

  const empty = entries.length === 0;

  return (
    <View style={styles.root}>
      <Screen footerSpace={88}>
        <ScreenHeader
          title="Progresso"
          subtitle="Evolução corporal"
          right={
            <Pressable onPress={handleBack} accessibilityRole="button" accessibilityLabel="Fechar">
              <Text style={styles.close}>Fechar</Text>
            </Pressable>
          }
        />

        <Card>
          <View style={styles.metrics} accessibilityLabel="Resumo de peso">
            <Metric
              label="Atual"
              value={formatKg(metrics.currentWeightKg)}
              accessibilityLabel="Peso atual"
            />
            <Metric
              label="Inicial"
              value={formatKg(metrics.startingWeightKg)}
              accessibilityLabel="Peso inicial"
            />
            <Metric
              label="Desde o início"
              value={formatDeltaKg(metrics.deltaFromStartKg)}
              accessibilityLabel="Diferença desde o início"
            />
            <Metric
              label="Desde o último"
              value={formatDeltaKg(metrics.deltaFromPreviousKg)}
              accessibilityLabel="Diferença desde o último"
            />
          </View>
          {bodyProfile.targetWeightKg != null ? (
            <Text style={styles.targetLine}>
              Distância até o alvo ({formatKg(bodyProfile.targetWeightKg)}):{' '}
              {formatDeltaKg(metrics.distanceToTargetKg)}
            </Text>
          ) : (
            <Text style={styles.targetLine}>Sem peso-alvo — só variação absoluta.</Text>
          )}
        </Card>

        <Section title="Tendência">
          <Card flat>
            {empty ? (
              <Text style={typography.body} accessibilityLabel="Nenhum registro ainda">
                Nenhum registro ainda.
              </Text>
            ) : (
              <>
                <Text style={typography.body}>{TREND_COPY[trend]}</Text>
                {trend !== 'insufficient' ? (
                  <Text style={styles.muted}>
                    Média recente: {formatKg(weeklyAvg)} · mudança semanal:{' '}
                    {formatDeltaKg(weeklyChange)}
                  </Text>
                ) : null}
                <Text style={styles.disclaimer}>
                  Estimativa educacional. Não é diagnóstico médico nem sugestão calórica.
                </Text>
              </>
            )}
          </Card>
        </Section>

        {chartPoints.length > 0 ? (
          <Section title="Gráfico">
            <Card flat>
              <TrendChartNumeric
                points={chartPoints}
                average={moving?.map((p) => ({ dateISO: p.dateISO, value: p.valueKg })) ?? null}
                title="Peso ao longo do tempo"
              />
            </Card>
          </Section>
        ) : null}

        <Section title="Histórico">
          {listDesc.length === 0 ? (
            <Text style={styles.muted}>Adicione o primeiro peso para começar.</Text>
          ) : (
            listDesc.map((item, index) => {
              const older = listDesc[index + 1];
              const delta = computeWeightDelta(older?.weightKg ?? null, item.weightKg);
              return (
                <Card key={item.id} flat style={styles.rowCard}>
                  <View style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.rowDate}>{formatCivilDate(item.dateISO)}</Text>
                      <Text style={styles.rowWeight}>
                        {formatKg(item.weightKg)}
                        {item.waistCm != null ? ` · cintura ${formatCm(item.waistCm)}` : ''}
                      </Text>
                      <Text style={styles.muted}>Δ {formatDeltaKg(delta)}</Text>
                    </View>
                    <View style={styles.rowActions}>
                      <Pressable
                        onPress={() => {
                          setEditing(item);
                          setFormOpen(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar registro de ${item.dateISO}`}
                      >
                        <Text style={styles.action}>Editar</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setDeleteTarget(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remover registro de ${item.dateISO}`}
                      >
                        <Text style={styles.danger}>Remover</Text>
                      </Pressable>
                    </View>
                  </View>
                </Card>
              );
            })
          )}
        </Section>
      </Screen>

      <View style={styles.footer}>
        <Button
          label="Registrar evolução"
          onPress={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        />
      </View>

      <BodyEntryFormModal
        visible={formOpen}
        initial={editing}
        defaultDateISO={defaultDublinDateISO()}
        busy={busy}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={(input) => void handleSubmit(input)}
      />

      <ConfirmSheet
        visible={Boolean(duplicate)}
        title="Já existe um registro nesta data"
        body="Deseja editar o registro existente?"
        onCancel={() => {
          setDuplicate(null);
        }}
        actions={[
          {
            label: 'Editar existente',
            onPress: () => {
              if (duplicate) {
                setEditing(duplicate);
                setFormOpen(true);
              }
              setDuplicate(null);
            },
          },
          {
            label: 'Cancelar',
            variant: 'outline',
            onPress: () => {
              setDuplicate(null);
            },
          },
        ]}
      />

      <ConfirmSheet
        visible={Boolean(deleteTarget)}
        title="Remover registro?"
        body="Esta ação apaga o registro de forma permanente."
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        actions={[
          { label: 'Apagar', onPress: () => void handleDelete() },
          { label: 'Cancelar', variant: 'outline', onPress: () => setDeleteTarget(null) },
        ]}
      />
    </View>
  );
}

function Metric({
  label,
  value,
  accessibilityLabel,
}: {
  label: string;
  value: string;
  accessibilityLabel: string;
}) {
  return (
    <View style={styles.metric} accessibilityLabel={accessibilityLabel}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  close: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.textOnDark,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metric: {
    minWidth: '45%',
    gap: 2,
  },
  metricValue: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 18,
    color: colors.forest,
  },
  metricLabel: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.textMuted,
  },
  targetLine: {
    ...typography.caption,
    marginTop: spacing.md,
  },
  muted: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  disclaimer: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  rowCard: {
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowText: { flex: 1 },
  rowDate: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
    color: colors.forest,
  },
  rowWeight: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text,
    marginTop: 2,
  },
  rowActions: {
    justifyContent: 'center',
    gap: spacing.sm,
  },
  action: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.orange,
  },
  danger: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.orange,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
