import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { ToastProvider } from '../src/components/ToastProvider';
import { AccountSessionProvider, CloudSyncProvider } from '../src/features/auth';
import { ThemeProvider } from '../src/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <ToastProvider>
            {/* Dark theme flag is OFF: keep StatusBar dark (light UI). */}
            <StatusBar style="dark" />
            <AccountSessionProvider>
              <CloudSyncProvider />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="profile" options={{ presentation: 'modal' }} />
                <Stack.Screen name="schedule" options={{ presentation: 'modal' }} />
                <Stack.Screen name="progress" options={{ presentation: 'modal' }} />
                <Stack.Screen name="account" options={{ presentation: 'modal' }} />
                <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
                <Stack.Screen name="meal-detail/[id]" options={{ presentation: 'modal' }} />
                <Stack.Screen name="meal-manual" options={{ presentation: 'modal' }} />
                <Stack.Screen name="recipe/[id]" options={{ presentation: 'modal' }} />
              </Stack>
            </AccountSessionProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
