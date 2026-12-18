import { Redirect } from 'expo-router';
import { ProfileScreen } from '../src/features/profile/ProfileScreen';
import { env } from '../src/lib/env';

/**
 * Legacy Profile modal at `/profile`.
 * With fitness nav ON, redirect to the Perfil tab (`/me`) to avoid a duplicate
 * URL with the tabs group and keep a single profile destination.
 */
export default function ProfileRoute() {
  if (env.useFitnessNav) {
    return <Redirect href="/me" />;
  }
  return <ProfileScreen variant="modal" />;
}
