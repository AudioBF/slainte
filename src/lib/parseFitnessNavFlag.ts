/**
 * Parse EXPO_PUBLIC_USE_FITNESS_NAV.
 *
 * | Valor          | Resultado |
 * |----------------|-----------|
 * | ausente / ""   | OFF       |
 * | "true"         | ON        |
 * | qualquer outro | OFF       |
 *
 * Default seguro: ausência = OFF (navegação legada). Não ativa dark mode,
 * body progress nem Treino — apenas o modelo de abas fitness.
 */
export function parseFitnessNavFlag(value: string | undefined | null): boolean {
  if (value == null || value === '') return false;
  return value === 'true';
}
