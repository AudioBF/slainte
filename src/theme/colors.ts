/**
 * Backward-compatible color tokens for the active light appearance.
 *
 * R1.1 maps legacy keys onto the AA-validated light semantic palette so existing
 * screens pick up contrast fixes without a rewrite. Prefer semantic names
 * (`primary`, `protein`, `textMuted`, …) for new code. Dark scheme values live
 * in `palettes.ts` and are only applied through ThemeProvider after migration.
 */
import { lightPalette } from './palettes';

export const colors = {
  /** Brand / primary (legacy name). */
  forest: lightPalette.primary,
  /** Legacy sage — now muted green for secondary fills / accents. */
  sage: lightPalette.textMuted,
  /** Ember accent (legacy orange) — AA on white and as button fill with white label. */
  orange: lightPalette.accent,
  /** Legacy gold — now carbs text (AA). Prefer `carbs` / `carbsFill`. */
  gold: lightPalette.carbs,
  navy: '#1A2744',
  cream: lightPalette.bg,
  white: lightPalette.surface,
  text: lightPalette.text,
  textMuted: lightPalette.textMuted,
  textOnDark: lightPalette.textOnDark,
  /** Decorative hairline. Interactive controls should use `borderStrong`. */
  border: lightPalette.border,
  borderStrong: lightPalette.borderStrong,
  success: lightPalette.success,
  danger: lightPalette.danger,
  warning: lightPalette.warning,
  warningBg: lightPalette.warningBg,
  dangerBg: lightPalette.dangerBg,
  info: lightPalette.info,
  focus: lightPalette.focus,
  track: lightPalette.track,
  scrim: lightPalette.scrim,
  surface: lightPalette.surface,
  surfaceSunken: lightPalette.surfaceSunken,
  surfaceRaised: lightPalette.surfaceRaised,
  primary: lightPalette.primary,
  onPrimary: lightPalette.onPrimary,
  accent: lightPalette.accent,
  /** Macro label / text colors (AA ≥ 4.5:1 on surface). */
  protein: lightPalette.protein,
  carbs: lightPalette.carbs,
  fat: lightPalette.fat,
  /** Macro bar / chart fills (AA ≥ 3:1 on surface). */
  proteinFill: lightPalette.proteinFill,
  carbsFill: lightPalette.carbsFill,
  fatFill: lightPalette.fatFill,
  chartAccent: lightPalette.chartAccent,
  chartSecondary: lightPalette.chartSecondary,
} as const;

export type AppColors = typeof colors;
