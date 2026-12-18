import { usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DietIcon,
  EvolutionIcon,
  MarketsIcon,
  MealIcon,
  ProfileIcon,
  ShoppingIcon,
  TodayIcon,
  TrainingIcon,
} from '../../components/TabIcons';
import { colors } from '../../theme/colors';
import { size, touch } from '../../theme/tokens';
import { getTabModel, parentTabFor, type TabRouteName } from './tabModel';

/** Map URL path → tab route name (hidden secondary routes included). */
function routeNameFromPath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '') return 'index';
  const segment = clean.replace(/^\//, '').split('/')[0] ?? 'index';
  return segment;
}

type TabBarRoute = {
  key: string;
  name: string;
};

type FitnessTabBarProps = {
  state: {
    index: number;
    routes: TabBarRoute[];
  };
  // Expo Router passes BottomTabDescriptorMap; keep options loosely typed.
  descriptors: Record<string, { options: Record<string, unknown> }>;
  // Navigator helpers from Expo Router Tabs — keep untyped to avoid RN peer friction.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  navigation: any;
  useFitnessNav: boolean;
};

function TabIcon({ name, color }: { name: string; color: string }) {
  switch (name as TabRouteName) {
    case 'index':
      return <TodayIcon color={color} />;
    case 'meal':
      return <MealIcon color={color} />;
    case 'diet':
      return <DietIcon color={color} />;
    case 'shopping':
      return <ShoppingIcon color={color} />;
    case 'markets':
      return <MarketsIcon color={color} />;
    case 'evolution':
      return <EvolutionIcon color={color} />;
    case 'me':
      return <ProfileIcon color={color} />;
    case 'training':
      return <TrainingIcon color={color} />;
    default:
      return <TodayIcon color={color} />;
  }
}

/**
 * Custom tab bar that highlights the parent tab for hidden secondary routes
 * (meal/shopping → Dieta) when fitness nav is ON.
 */
export function FitnessTabBar({ state, descriptors, navigation, useFitnessNav }: FitnessTabBarProps) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const model = getTabModel(useFitnessNav);
  // Prefer pathname so deep links / router.push to hidden tabs still highlight the parent.
  const fromPath = routeNameFromPath(pathname);
  const fromState = String(state.routes[state.index]?.name ?? 'index');
  const focusedName = fromPath || fromState;
  const parent = parentTabFor(focusedName);
  const highlighted = parent ?? focusedName;

  const visibleRoutes = model.visible
    .map((tab) => state.routes.find((r) => r.name === tab.name))
    .filter((r): r is TabBarRoute => Boolean(r));

  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
      accessibilityRole="tablist"
    >
      {visibleRoutes.map((route) => {
        const focused = highlighted === route.name;
        const { options } = descriptors[route.key];
        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : typeof options.title === 'string'
              ? options.title
              : route.name;
        const color = focused ? colors.primary : colors.textMuted;
        const a11yLabel =
          typeof options.tabBarAccessibilityLabel === 'string'
            ? options.tabBarAccessibilityLabel
            : String(label);
        const testID =
          typeof options.tabBarTestID === 'string' ? options.tabBarTestID : undefined;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={a11yLabel}
            testID={testID}
            // RN Web does not always mirror accessibilityState.selected → aria-selected.
            {...({ 'aria-selected': focused, 'data-parent-active': focused ? 'true' : 'false' } as object)}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }}
            style={styles.item}
          >
            <TabIcon name={route.name} color={color} />
            <Text style={[styles.label, { color }]} numberOfLines={1}>
              {String(label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: size.tabBarFallback,
    paddingTop: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: Math.max(touch.min, 48),
    gap: 2,
  },
  label: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
  },
});
