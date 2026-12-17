import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { getSupabase } from '../../services/supabase/client';
import { colors } from '../../theme/colors';
import { bindAccountSession, bootstrapAccountSession } from './accountSession';
import {
  publishAccountSessionOwner,
  startAccountSessionBroadcast,
} from './accountSessionBroadcast';
import {
  isAccountSessionReady,
  subscribeAccountSession,
} from './accountSessionState';
import { useAuth } from './useAuth';

type Props = {
  children: ReactNode;
};

async function resolveAuthUserIdFromSupabase(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

/**
 * Resolves auth, binds the account-scoped persistence namespace, and withholds
 * private UI until ownership-checked hydration completes.
 * Also starts multi-tab reconciliation (BroadcastChannel + visibility).
 */
export function AccountSessionProvider({ children }: Props) {
  const { user, loading: authLoading, configured } = useAuth();
  const [ready, setReady] = useState(isAccountSessionReady());

  useEffect(() => {
    return subscribeAccountSession(() => {
      const nextReady = isAccountSessionReady();
      setReady(nextReady);
      if (nextReady) {
        publishAccountSessionOwner();
      }
    });
  }, []);

  useEffect(() => {
    return startAccountSessionBroadcast({
      resolveAuthUserId: configured
        ? resolveAuthUserIdFromSupabase
        : async () => null,
    });
  }, [configured]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (authLoading) return;
      if (!configured) {
        await bootstrapAccountSession(async () => null);
        return;
      }
      if (!cancelled) {
        await bindAccountSession(user?.id ?? null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, configured, user?.id]);

  if (authLoading || !ready) {
    return (
      <View style={styles.loading} accessibilityLabel="A carregar sessão">
        <ActivityIndicator color={colors.forest} size="large" />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
});
