import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  DietIcon,
  EvolutionIcon,
  MarketsIcon,
  MealIcon,
  ProfileIcon,
  ShoppingIcon,
  TodayIcon,
  TrainingIcon,
} from '../../src/components/TabIcons';
import { FitnessTabBar } from '../../src/features/navigation/FitnessTabBar';
import { getTabModel, isHiddenTab } from '../../src/features/navigation/tabModel';
import { isAccountSessionReady, subscribeAccountSession } from '../../src/features/auth';
import { env } from '../../src/lib/env';
import { useAppStore, useStoreHydrated } from '../../src/store/useAppStore';
import { colors } from '../../src/theme/colors';

export default function TabLayout() {
  const hydrated = useStoreHydrated();
  const [accountReady, setAccountReady] = useState(isAccountSessionReady());
  const onboardingComplete = useAppStore((s) => s.profile.onboardingComplete);
  const useFitnessNav = env.useFitnessNav;
  const model = getTabModel(useFitnessNav);

  useEffect(() => subscribeAccountSession(() => setAccountReady(isAccountSessionReady())), []);

  if (!hydrated || !accountReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  if (!onboardingComplete) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      backBehavior={useFitnessNav ? 'history' : 'firstRoute'}
      tabBar={
        useFitnessNav
          ? (props) => (
              <FitnessTabBar
                state={props.state}
                descriptors={props.descriptors}
                navigation={props.navigation}
                useFitnessNav={useFitnessNav}
              />
            )
          : undefined
      }
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoje',
          href: isHiddenTab(useFitnessNav, 'index') ? null : undefined,
          tabBarIcon: ({ color }) => <TodayIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="meal"
        options={{
          title: 'Refeição',
          href: isHiddenTab(useFitnessNav, 'meal') ? null : undefined,
          tabBarIcon: ({ color }) => <MealIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="diet"
        options={{
          title: 'Dieta',
          href: isHiddenTab(useFitnessNav, 'diet') ? null : undefined,
          tabBarIcon: ({ color }) => <DietIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: 'Compras',
          href: isHiddenTab(useFitnessNav, 'shopping') ? null : undefined,
          tabBarIcon: ({ color }) => <ShoppingIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="markets"
        options={{
          title: 'Mercados',
          href: isHiddenTab(useFitnessNav, 'markets') ? null : undefined,
          tabBarIcon: ({ color }) => <MarketsIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="evolution"
        options={{
          title: 'Evolução',
          href: model.visible.some((t) => t.name === 'evolution') ? undefined : null,
          tabBarIcon: ({ color }) => <EvolutionIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: 'Perfil',
          href: model.visible.some((t) => t.name === 'me') ? undefined : null,
          tabBarIcon: ({ color }) => <ProfileIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="training"
        options={{
          title: 'Treino',
          // Owner: Treino stays hidden until Workout Engine exists.
          href: null,
          tabBarIcon: ({ color }) => <TrainingIcon color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: 64,
    paddingBottom: 8,
    paddingTop: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  tabLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
  },
  tabItem: {
    minHeight: 48,
  },
});
