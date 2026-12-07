import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../../theme/tokens';

export interface AmbientBackdropProps {
  children?: React.ReactNode;
  testID?: string;
}

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  children,
  testID = 'ambient-backdrop',
}) => {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, {
        duration: 7000,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true
    );
  }, [pulse]);

  const tealAuraStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 + pulse.value * 0.08 },
      { translateY: pulse.value * -10 },
    ],
    opacity: 0.55 + pulse.value * 0.18,
  }));

  const navyAuraStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1.04 - pulse.value * 0.06 },
      { translateX: pulse.value * 8 },
    ],
    opacity: 0.22 + (1 - pulse.value) * 0.12,
  }));

  return (
    <View testID={testID} style={styles.container}>
      <LinearGradient
        colors={[colors.canvasWarmWash, colors.canvasBase, colors.canvasElevated]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View
        pointerEvents="none"
        style={[styles.orbBase, styles.tealOrb, tealAuraStyle]}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.orbBase, styles.navyOrb, navyAuraStyle]}
      />

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvasBase,
  },
  orbBase: {
    position: 'absolute',
    borderRadius: 999,
  },
  tealOrb: {
    width: 340,
    height: 340,
    top: -60,
    right: -70,
    backgroundColor: colors.tealHalo,
  },
  navyOrb: {
    width: 380,
    height: 380,
    bottom: -110,
    left: -100,
    backgroundColor: colors.navySubtle,
  },
});
