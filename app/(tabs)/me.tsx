import { Redirect } from 'expo-router';
import { ProfileScreen } from '../../src/features/profile/ProfileScreen';
import { env } from '../../src/lib/env';

/**
 * Perfil tab at `/me` (fitness nav ON).
 * Flag OFF: redirect to the legacy `/profile` modal so deep links stay safe.
 */
export default function MeTab() {
  if (!env.useFitnessNav) {
    return <Redirect href="/profile" />;
  }
  return <ProfileScreen variant="tab" />;
}
