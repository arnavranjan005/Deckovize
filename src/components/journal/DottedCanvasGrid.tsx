import React from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { colors } from '../../theme/tokens';

const DOT_TILE = require('../../../assets/moodboard/dot-tile.png');

export interface DottedCanvasGridProps {
  width: number;
  height: number;
}

/**
 * Subtle dotted paper/glass grid background for Expanded Spatial Canvas mode.
 */
export const DottedCanvasGrid: React.FC<DottedCanvasGridProps> = ({
  width,
  height,
}) => {
  if (Platform.OS === 'web') {
    return (
      <View
        testID="spatial-canvas-grid"
        pointerEvents="none"
        style={[
          styles.base,
          {
            width,
            height,
            backgroundImage:
              'radial-gradient(rgba(12, 31, 63, 0.14) 1.25px, transparent 1.25px)',
            backgroundSize: '28px 28px',
          } as object,
        ]}
      />
    );
  }

  return (
    <View
      testID="spatial-canvas-grid"
      pointerEvents="none"
      style={[styles.base, { width, height }]}
    >
      <Image
        source={DOT_TILE}
        resizeMode="repeat"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.glassSubtleBorder,
    backgroundColor: 'rgba(246, 249, 252, 0.35)',
  },
});
