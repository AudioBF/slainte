import { Redirect } from 'expo-router';
import { EvolutionScreen } from '../../src/features/evolution';
import { env } from '../../src/lib/env';

/**
 * Evolução tab — R1.4 nutrition history.
 * Body Progress stays behind its own flag; Treino stays hidden from the UX.
 */
export default function EvolutionTab() {
  if (!env.useFitnessNav) {
    return <Redirect href="/" />;
  }
  return <EvolutionScreen />;
}
