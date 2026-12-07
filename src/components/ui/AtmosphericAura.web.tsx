import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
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
};

const styles = StyleSheet.create({
  orbBase: {
    position: 'absolute',
  },
});
