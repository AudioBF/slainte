/**
 * Parse explícito de EXPO_PUBLIC_USE_BODY_PROGRESS.
 *
 * | Valor          | Resultado |
 * |----------------|-----------|
 * | ausente / ""   | OFF       |
 * | "true"         | ON        |
 * | "false"        | OFF       |
 * | qualquer outro | OFF       |
 */
export function parseBodyProgressFlag(value: string | undefined | null): boolean {
  if (value == null || value === '') return false;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return false;
}
