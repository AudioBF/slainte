import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { colors } from '../theme/colors';
import { motion } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { typography } from '../theme/typography';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  current: number;
  goal: number;
  size?: number;
};

export function CalorieRing({ current, goal, size = 160 }: Props) {
  const { reduceMotion } = useTheme();
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const safeGoal = goal > 0 ? goal : 0;
  const targetProgress = safeGoal > 0 ? Math.min(current / safeGoal, 1) : 0;
  const overTarget = safeGoal > 0 && current > safeGoal;
  const anim = useRef(new Animated.Value(reduceMotion ? targetProgress : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      anim.setValue(targetProgress);
      return;
    }
    anim.setValue(0);
    const animation = Animated.timing(anim, {
      toValue: targetProgress,
      duration: motion.ring,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [anim, targetProgress, reduceMotion]);

  const strokeDashoffset = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  const currentRounded = Math.round(current);
  const a11yLabel = overTarget
    ? `${currentRounded} de ${safeGoal} calorias consumidas, acima da meta`
    : `${currentRounded} de ${safeGoal} calorias consumidas`;

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessibilityRole="progressbar"
      accessibilityLabel={a11yLabel}
      accessibilityValue={{
        min: 0,
        max: safeGoal || 100,
        now: Math.min(currentRounded, safeGoal || currentRounded),
        text: a11yLabel,
      }}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.track}
          strokeWidth={stroke}
          fill="none"
        />
        <G transform={`rotate(-90 ${center} ${center})`}>
          <AnimatedCircle
            cx={center}
            cy={center}
            r={radius}
            stroke={colors.primary}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </G>
      </Svg>
      <View style={styles.center} pointerEvents="none" importantForAccessibility="no">
        <Text style={[styles.value, typography.numeric]}>{currentRounded}</Text>
        <Text style={styles.label}>de {safeGoal} kcal</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
  },
  value: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 32,
    color: colors.primary,
  },
  label: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
});
