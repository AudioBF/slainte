/**
 * Parse EXPO_PUBLIC_USE_DARK_THEME.
 *
 * | Valor          | Resultado |
 * |----------------|-----------|
 * | ausente / ""   | OFF       |
 * | "true"         | ON        |
 * | qualquer outro | OFF       |
 *
 * Default seguro: ausência = OFF. Dark mode must stay OFF until every
 * screen has migrated to ThemeProvider tokens (R1.1 / R1.5).
 */
export function parseDarkThemeFlag(value: string | undefined | null): boolean {
  if (value == null || value === '') return false;
  return value === 'true';
}
