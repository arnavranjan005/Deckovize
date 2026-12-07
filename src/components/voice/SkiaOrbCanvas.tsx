import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BlurMask,
  Canvas,
  Circle,
  Fill,
  Group,
  Shader,
  Skia,
} from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';
import { ORB_SKSL } from './orbShader';
import { colors } from '../../theme/tokens';

export interface SkiaOrbCanvasProps {
  size: number;
  time: SharedValue<number>;
  speed: SharedValue<number>;
  wobble: SharedValue<number>;
  lobes: SharedValue<number>;
  swirl: SharedValue<number>;
  halo: SharedValue<number>;
  radiusScale: SharedValue<number>;
  ringPulse: SharedValue<number>;
  amplitude: SharedValue<number>;
  ripple: SharedValue<number>;
  rippleOriginX: SharedValue<number>;
  rippleOriginY: SharedValue<number>;
  coreColor: SharedValue<number[]>;
  midColor: SharedValue<number[]>;
  tealColor: SharedValue<number[]>;
  haloColor: SharedValue<number[]>;
}

export const SkiaOrbCanvas: React.FC<SkiaOrbCanvasProps> = ({
  size,
  time,
  speed,
  wobble,
  lobes,
  swirl,
  halo,
  radiusScale,
  ringPulse,
  amplitude,
  ripple,
  rippleOriginX,
  rippleOriginY,
  coreColor,
  midColor,
  tealColor,
  haloColor,
}) => {
  const effect = useMemo(() => Skia.RuntimeEffect.Make(ORB_SKSL), []);

  const uniforms = useDerivedValue(() => ({
    u_resolution: [size, size],
    u_time: time.value,
    u_speed: speed.value,
    u_wobble: wobble.value,
    u_lobes: lobes.value,
    u_swirl: swirl.value,
    u_halo: halo.value,
    u_radiusScale: radiusScale.value,
    u_ringPulse: ringPulse.value,
    u_amplitude: amplitude.value,
    u_ripple: ripple.value,
    u_rippleOrigin: [rippleOriginX.value, rippleOriginY.value],
    u_coreColor: coreColor.value,
    u_midColor: midColor.value,
    u_tealColor: tealColor.value,
    u_haloColor: haloColor.value,
  }));

  if (!effect) {
    // Graceful vector metaball fallback if shader compilation fails
    const center = size / 2;
    return (
      <View testID="globular-orb-skia-fallback" style={{ width: size, height: size }}>
        <Canvas style={styles.canvas}>
          <Group>
            <Circle cx={center} cy={center} r={size * 0.36} color={colors.tealHalo}>
              <BlurMask blur={20} style="normal" />
            </Circle>
            <Circle cx={center} cy={center} r={size * 0.27} color={colors.navySecondary} />
            <Circle cx={center - 8} cy={center - 10} r={size * 0.14} color={colors.tealGlow}>
              <BlurMask blur={14} style="normal" />
            </Circle>
          </Group>
        </Canvas>
      </View>
    );
  }

  return (
    <View testID="globular-orb-skia-canvas" style={{ width: size, height: size }}>
      <Canvas style={styles.canvas}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
};

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
});
