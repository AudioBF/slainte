import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { EmptyState } from '../../src/components/EmptyState';
import { InputField } from '../../src/components/InputField';
import { AiLoadingSkeleton } from '../../src/components/AiLoadingSkeleton';
import { ProgressBar } from '../../src/components/ProgressBar';
import { Screen } from '../../src/components/Screen';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Section, SectionAction } from '../../src/components/Section';
import { ShoppingSectionList, useShoppingListGenerator } from '../../src/features/shopping';
import { SHOPPING_LIST_MESSAGES } from '../../src/constants/ai-messages';
import { hapticLight, hapticSuccess } from '../../src/lib/haptics';
import { useToast } from '../../src/components/ToastProvider';
import { env } from '../../src/lib/env';
import { useAppStore } from '../../src/store/useAppStore';
import { colors } from '../../src/theme/colors';
import { spacing } from '../../src/theme/tokens';
import { typography } from '../../src/theme/typography';

export default function ShoppingScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const shopping = useAppStore((s) => s.shopping);
  const plannedMeals = useAppStore((s) => s.plannedMeals);
  const toggleShoppingItem = useAppStore((s) => s.toggleShoppingItem);
  const addShoppingItem = useAppStore((s) => s.addShoppingItem);
  const removeShoppingItem = useAppStore((s) => s.removeShoppingItem);
  const clearCheckedShopping = useAppStore((s) => s.clearCheckedShopping);
  const setAllShoppingChecked = useAppStore((s) => s.setAllShoppingChecked);
  const { generate, loading: generating, error } = useShoppingListGenerator();

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('');

  const checked = shopping.filter((i) => i.checked).length;
  const hasItems = shopping.length > 0;
  const allChecked = hasItems && checked === shopping.length;
  const anyChecked = checked > 0;
  const hasPlan = plannedMeals.length > 0;

  function handleToggle(id: string) {
    hapticLight();
    toggleShoppingItem(id);
  }

  async function handleGenerate() {
    await generate();
    hapticSuccess();
    showToast('Lista de compras atualizada');
  }

  function handleAdd() {
    if (!newName.trim()) return;
    addShoppingItem(newName.trim(), newQty.trim() || '1 un');
    setNewName('');
    setNewQty('');
    setShowAdd(false);
  }

  function handleMarkAll() {
    hapticLight();
    setAllShoppingChecked(true);
  }

  function handleUnmarkAll() {
    hapticLight();
    setAllShoppingChecked(false);
  }

  function handleBackToDiet() {
    if (typeof router.canGoBack === 'function' && router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/diet');
  }

  return (
    <Screen>
      <ScreenHeader
        title="Compras"
        subtitle="Compras da semana a partir do plano"
        onBack={env.useFitnessNav ? handleBackToDiet : undefined}
        backLabel="Voltar para Dieta"
      />

      <Card>
        <ProgressBar
          current={checked}
          total={shopping.length}
          label="Progresso do carrinho"
        />
        <View style={styles.actions}>
          <Button
            label={generating ? 'Gerando lista…' : 'Gerar da semana'}
            onPress={handleGenerate}
            variant="outline"
            style={styles.genBtn}
            disabled={generating || !hasPlan}
          />
          {hasItems ? (
            <>
              <Button
                label="Marcar todos"
                onPress={handleMarkAll}
                variant="outline"
                style={styles.genBtn}
                disabled={allChecked}
              />
              <Button
                label="Desmarcar todos"
                onPress={handleUnmarkAll}
                variant="outline"
                style={styles.genBtn}
                disabled={!anyChecked}
              />
            </>
          ) : null}
          {anyChecked ? (
            <Button
              label="Limpar marcados"
              onPress={clearCheckedShopping}
              variant="outline"
              style={styles.genBtn}
            />
          ) : null}
        </View>
        {!hasPlan ? (
          <Text style={styles.hint}>Primeiro gere o cardápio em Dieta, depois volte aqui.</Text>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {generating ? (
          <AiLoadingSkeleton variant="shopping" messages={SHOPPING_LIST_MESSAGES} active={generating} />
        ) : null}
      </Card>

      <Section
        title="Lista da semana"
        subtitle={shopping.length ? `${shopping.length - checked} itens restantes` : undefined}
        action={
          <SectionAction
            label={showAdd ? 'Cancelar' : '+ Item'}
            onPress={() => setShowAdd((v) => !v)}
          />
        }
      />

      {showAdd ? (
        <Card style={styles.addCard}>
          <InputField
            label="Alimento"
            placeholder="Ex: peito de frango"
            value={newName}
            onChangeText={setNewName}
          />
          <InputField
            label="Quantidade"
            placeholder="Ex: 500 g"
            value={newQty}
            onChangeText={setNewQty}
          />
          <Button label="Adicionar à lista" onPress={handleAdd} style={{ marginTop: spacing.md }} />
        </Card>
      ) : null}

      {shopping.length === 0 ? (
        <Card>
          <EmptyState
            title="Lista vazia"
            message={
              hasPlan
                ? 'Toque em Gerar da semana para montar a lista.'
                : 'Primeiro gere o cardápio em Dieta, depois volte aqui.'
            }
          />
        </Card>
      ) : (
        <ShoppingSectionList
          items={shopping}
          onToggle={handleToggle}
          onRemove={removeShoppingItem}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  genBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  hint: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  error: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.orange,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  addCard: {
    backgroundColor: colors.cream,
  },
});
