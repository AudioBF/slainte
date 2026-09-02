import { roundKg } from '../../domain/body-progress';

export function formatKg(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${roundKg(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
}

export function formatCm(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '';
  return `${roundKg(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} cm`;
}

export function formatDeltaKg(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const rounded = roundKg(value);
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
}

export function formatCivilDate(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('pt-BR', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const TARGET_DIRECTION_OPTIONS = [
  { value: 'lose' as const, label: 'Emagrecimento', description: 'Reduzir o peso ao longo do tempo' },
  { value: 'gain' as const, label: 'Ganho', description: 'Aumentar o peso de forma gradual' },
  { value: 'maintain' as const, label: 'Manutenção', description: 'Estabilizar o peso atual' },
  {
    value: 'recompose' as const,
    label: 'Recomposição',
    description: 'Registo apenas — sem lógica extra neste momento',
  },
];
