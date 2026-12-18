/**
 * Parse EXPO_PUBLIC_USE_MANUAL_MEAL_ENTRY.
 *
 * | Valor          | Resultado |
 * |----------------|-----------|
 * | ausente / ""   | OFF       |
 * | "true"         | ON        |
 * | qualquer outro | OFF       |
 *
 * Default seguro: ausência = OFF. Não altera navegação fitness, dark mode
 * nem body progress — apenas o fluxo de registo manual de refeição.
 */
export function parseManualMealEntryFlag(value: string | undefined | null): boolean {
  if (value == null || value === '') return false;
  return value === 'true';
}
