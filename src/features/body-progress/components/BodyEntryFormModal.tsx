import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { Button } from '../../../components/Button';
import { InputField } from '../../../components/InputField';
import {
  defaultDublinDateISO,
  parseOptionalNumber,
  validateBodyProgressEntryInput,
  type BodyProgressEntry,
} from '../../../domain/body-progress';
import { colors } from '../../../theme/colors';
import { radius, spacing } from '../../../theme/tokens';

type Props = {
  visible: boolean;
  initial?: BodyProgressEntry | null;
  defaultDateISO?: string;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (input: {
    dateISO: string;
    weightKg: number;
    waistCm: number | null;
    notes: string | null;
  }) => void;
};

export function BodyEntryFormModal({
  visible,
  initial,
  defaultDateISO,
  busy = false,
  onClose,
  onSubmit,
}: Props) {
  const [dateISO, setDateISO] = useState(defaultDateISO ?? defaultDublinDateISO());
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setDateISO(initial?.dateISO ?? defaultDateISO ?? defaultDublinDateISO());
    setWeight(initial ? String(initial.weightKg) : '');
    setWaist(initial?.waistCm != null ? String(initial.waistCm) : '');
    setNotes(initial?.notes ?? '');
    setError(null);
  }, [visible, initial, defaultDateISO]);

  if (!visible) return null;

  function handleSave() {
    const weightKg = parseOptionalNumber(weight);
    const waistCm = waist.trim() ? parseOptionalNumber(waist) : null;
    if (weightKg == null || Number.isNaN(weightKg)) {
      setError('Informe um peso válido.');
      return;
    }
    if (waistCm != null && Number.isNaN(waistCm)) {
      setError('Cintura inválida.');
      return;
    }
    const result = validateBodyProgressEntryInput({
      dateISO,
      weightKg,
      waistCm,
      notes: notes.trim() || null,
    });
    if (!result.ok) {
      setError(result.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }
    onSubmit({
      dateISO,
      weightKg,
      waistCm,
      notes: notes.trim() || null,
    });
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar formulário"
        />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {initial ? 'Editar registro' : 'Registrar evolução'}
          </Text>
          <InputField
            label="Data (AAAA-MM-DD)"
            value={dateISO}
            onChangeText={setDateISO}
            autoCapitalize="none"
            selectTextOnFocus
            accessibilityLabel="Data do registro"
          />
          <InputField
            label="Peso (kg)"
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            accessibilityLabel="Peso em quilogramas"
          />
          <InputField
            label="Cintura (cm, opcional)"
            value={waist}
            onChangeText={setWaist}
            keyboardType="decimal-pad"
            accessibilityLabel="Cintura em centímetros"
          />
          <InputField
            label="Notas (opcional)"
            value={notes}
            onChangeText={setNotes}
            multiline
            accessibilityLabel="Notas"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Button label="Cancelar" onPress={onClose} variant="outline" disabled={busy} />
            <Button
              label={initial ? 'Salvar alterações' : 'Guardar'}
              onPress={handleSave}
              disabled={busy}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(27, 67, 50, 0.45)',
    justifyContent: 'flex-end',
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    zIndex: 1,
  },
  title: {
    fontFamily: 'Fraunces_700Bold',
    fontSize: 22,
    color: colors.forest,
    marginBottom: spacing.sm,
  },
  error: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.orange,
    marginTop: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
