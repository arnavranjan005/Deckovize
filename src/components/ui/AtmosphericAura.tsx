import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import Animated, { AnimatedStyle } from 'react-native-reanimated';

export interface AtmosphericAuraProps {
  size: number;
  coreColor: string;
  midColor: string;
  edgeColor: string;
  style: StyleProp<AnimatedStyle<ViewStyle>>;
  testID: string;
}

export const AtmosphericAura: React.FC<AtmosphericAuraProps> = ({
  size,
  coreColor,
  midColor,
  edgeColor,
  style,
  testID,
}) => {
  const radius = size / 2;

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

const styles = StyleSheet.create({
  orbBase: {
    position: 'absolute',
  },
});
