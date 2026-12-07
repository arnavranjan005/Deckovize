import React, { useEffect } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import Animated, {
  AnimatedStyle,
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

interface AtmosphericAuraProps {
  size: number;
  coreColor: string;
  midColor: string;
  edgeColor: string;
  style: StyleProp<AnimatedStyle<ViewStyle>>;
  testID: string;
}

const AtmosphericAura: React.FC<AtmosphericAuraProps> = ({
  size,
  coreColor,
  midColor,
  edgeColor,
  style,
  testID,
}) => {
  const radius = size / 2;

  if (Platform.OS === 'web') {
    return (
      <Animated.View
        testID={testID}
        pointerEvents="none"
        style={[
          styles.orbBase,
          {
            width: size,
            height: size,
            backgroundImage: `radial-gradient(circle at 50% 50%, ${coreColor} 0%, ${midColor} 38%, ${edgeColor} 72%)`,
          } as object,
          style,
        ]}
      />
    );
  }

  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[styles.orbBase, { width: size, height: size }, style]}
    >
      <Canvas style={{ width: size, height: size }}>
        <Circle cx={radius} cy={radius} r={radius}>
          <RadialGradient
            c={vec(radius, radius)}
            r={radius}
            colors={[coreColor, midColor, edgeColor]}
            positions={[0, 0.4, 1]}
          />
        </Circle>
      </Canvas>
    </Animated.View>
  );
};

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
    opacity: 0.72 + pulse.value * 0.18,
  }));

  const navyAuraStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1.04 - pulse.value * 0.06 },
      { translateX: pulse.value * 8 },
    ],
    opacity: 0.65 + (1 - pulse.value) * 0.2,
  }));

  const mistAuraStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 0.98 + pulse.value * 0.05 },
      { translateX: -pulse.value * 6 },
    ],
    opacity: 0.55 + pulse.value * 0.15,
  }));

  return (
    <View testID={testID} style={styles.container}>
      <LinearGradient
        colors={[colors.canvasWarmWash, colors.canvasBase, colors.canvasElevated]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <AtmosphericAura
        testID="ambient-aura-teal"
        size={420}
        coreColor="rgba(92, 225, 230, 0.26)"
        midColor="rgba(140, 238, 242, 0.11)"
        edgeColor="rgba(92, 225, 230, 0)"
        style={[styles.tealOrb, tealAuraStyle]}
      />
      <AtmosphericAura
        testID="ambient-aura-mist"
        size={340}
        coreColor="rgba(43, 184, 196, 0.12)"
        midColor="rgba(140, 238, 242, 0.05)"
        edgeColor="rgba(43, 184, 196, 0)"
        style={[styles.mistOrb, mistAuraStyle]}
      />
      <AtmosphericAura
        testID="ambient-aura-navy"
        size={460}
        coreColor="rgba(19, 43, 82, 0.10)"
        midColor="rgba(12, 31, 63, 0.04)"
        edgeColor="rgba(12, 31, 63, 0)"
        style={[styles.navyOrb, navyAuraStyle]}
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
  },
  tealOrb: {
    top: -110,
    right: -110,
  },
  mistOrb: {
    top: '30%',
    left: -130,
  },
  navyOrb: {
    bottom: -150,
    left: -140,
  },
});
