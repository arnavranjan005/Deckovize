import React, { useEffect } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { VoiceState } from '../../types/app';
import { springs } from '../../theme/tokens';
import { triggerLightHaptic } from '../../utils/haptics';
import {
  DEFAULT_ORB_DRAWER_LAYOUT,
  getOrbTransformForProgress,
  OrbDrawerLayout,
} from './drawerGeometry';
import { ORB_STATE_CONFIGS } from './orbShader';
import { SkiaOrbSurface } from './SkiaOrbSurface';

export interface GlobularOrbProps {
  voiceState: VoiceState;
  isActive?: boolean;
  drawerProgress?: SharedValue<number>;
  externalAmplitude?: SharedValue<number>;
  onPress?: () => void;
  onLongPress?: () => void;
  drawerLayout?: OrbDrawerLayout;
  size?: number;
  testID?: string;
}

export const GlobularOrb: React.FC<GlobularOrbProps> = ({
  voiceState,
  isActive = true,
  drawerProgress,
  externalAmplitude,
  onPress,
  onLongPress,
  drawerLayout = DEFAULT_ORB_DRAWER_LAYOUT,
  size = 216,
  testID = 'living-orb-button',
}) => {
  const fallbackProgress = useSharedValue(0);
  const progressRef = drawerProgress ?? fallbackProgress;

  const initialCfg = ORB_STATE_CONFIGS[voiceState];

  const time = useSharedValue(0);
  const speed = useSharedValue(initialCfg.speed);
  const wobble = useSharedValue(initialCfg.wobble);
  const lobes = useSharedValue(initialCfg.lobes);
  const swirl = useSharedValue(initialCfg.swirl);
  const halo = useSharedValue(initialCfg.halo);
  const radiusScale = useSharedValue(initialCfg.radiusScale);
  const ringPulse = useSharedValue(initialCfg.ringPulse);
  const levitateAmp = useSharedValue(initialCfg.levitateAmp);
  const levitateY = useSharedValue(0);

  const coreColor = useSharedValue<number[]>([...initialCfg.coreColor]);
  const midColor = useSharedValue<number[]>([...initialCfg.midColor]);
  const tealColor = useSharedValue<number[]>([...initialCfg.tealColor]);
  const haloColor = useSharedValue<number[]>([...initialCfg.haloColor]);

  const activeStateCode = useSharedValue(
    voiceState === 'idle'
      ? 0
      : voiceState === 'listening'
        ? 1
        : voiceState === 'thinking'
          ? 2
          : 3
  );
  const simulatedAmplitude = useSharedValue(0.08);
  const ripple = useSharedValue(0);
  const rippleOriginX = useSharedValue(0);
  const rippleOriginY = useSharedValue(0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    const cfg = ORB_STATE_CONFIGS[voiceState];
    const timingCfg = { duration: 520 };
    speed.value = withTiming(cfg.speed, timingCfg);
    wobble.value = withTiming(cfg.wobble, timingCfg);
    lobes.value = withTiming(cfg.lobes, timingCfg);
    swirl.value = withTiming(cfg.swirl, timingCfg);
    halo.value = withTiming(cfg.halo, timingCfg);
    radiusScale.value = withTiming(cfg.radiusScale, timingCfg);
    ringPulse.value = withTiming(cfg.ringPulse, timingCfg);
    levitateAmp.value = withTiming(cfg.levitateAmp, timingCfg);
    coreColor.value = withTiming([...cfg.coreColor], timingCfg);
    midColor.value = withTiming([...cfg.midColor], timingCfg);
    tealColor.value = withTiming([...cfg.tealColor], timingCfg);
    haloColor.value = withTiming([...cfg.haloColor], timingCfg);
    activeStateCode.value =
      voiceState === 'idle'
        ? 0
        : voiceState === 'listening'
          ? 1
          : voiceState === 'thinking'
            ? 2
            : 3;
  }, [
    voiceState,
    speed,
    wobble,
    lobes,
    swirl,
    halo,
    radiusScale,
    ringPulse,
    levitateAmp,
    coreColor,
    midColor,
    tealColor,
    haloColor,
    activeStateCode,
  ]);

  const frameCallback = useFrameCallback((frameInfo) => {
    const rawDt = (frameInfo.timeSincePreviousFrame ?? 16.6) / 1000;
    const dt = Math.min(rawDt, 0.05);
    time.value += dt;

    const t = time.value;
    levitateY.value = Math.sin(t * 1.85) * levitateAmp.value;

    if (ripple.value > 0) {
      ripple.value = Math.max(0, ripple.value - dt * 2.1);
    }

    const code = activeStateCode.value;
    if (code === 1) {
      // Listening: attentive mic-reactive envelope
      simulatedAmplitude.value =
        0.16 + 0.14 * Math.abs(Math.sin(t * 4.2) * Math.cos(t * 1.9));
    } else if (code === 2) {
      // Thinking: subtle internal shimmer pulse
      simulatedAmplitude.value = 0.12 + 0.06 * Math.sin(t * 5.0);
    } else if (code === 3) {
      // Speaking: expressive multi-syllable speech cadence
      const cadence =
        Math.sin(t * 6.4) * 0.5 +
        Math.sin(t * 11.2 + 0.8) * 0.35 +
        Math.cos(t * 3.1) * 0.15;
      simulatedAmplitude.value = 0.14 + Math.max(0, cadence) * 0.28;
    } else {
      // Idle: calm breathing floor
      simulatedAmplitude.value = 0.05 + 0.03 * Math.sin(t * 1.4);
    }
  }, isActive);

  useEffect(() => {
    frameCallback.setActive(isActive);
  }, [isActive, frameCallback]);

  const effectiveAmplitude = useDerivedValue(() => {
    return externalAmplitude ? externalAmplitude.value : simulatedAmplitude.value;
  });

  const containerAnimatedStyle = useAnimatedStyle(() => {
    const drawerTransform = getOrbTransformForProgress(
      progressRef.value,
      drawerLayout
    );
    return {
      opacity: drawerTransform.opacity,
      transform: [
        { translateY: drawerTransform.translateY },
        { scale: drawerTransform.scale * pressScale.value },
      ],
    };
  });

  const orbVisualAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: levitateY.value }],
  }));

  const handlePressIn = () => {
    pressScale.value = withSpring(0.95, springs.tactile);
  };

  const handlePressOut = () => {
    pressScale.value = withSpring(1, springs.tactile);
  };

  const handlePress = (event: GestureResponderEvent) => {
    const locX = event?.nativeEvent?.locationX;
    const locY = event?.nativeEvent?.locationY;
    if (typeof locX === 'number' && typeof locY === 'number') {
      rippleOriginX.value = (locX - size / 2) / size;
      rippleOriginY.value = (locY - size / 2) / size;
    } else {
      rippleOriginX.value = 0;
      rippleOriginY.value = 0;
    }
    ripple.value = 1;
    void triggerLightHaptic();
    onPress?.();
  };

  return (
    <Animated.View
      testID="globular-orb-container"
      style={[styles.wrapper, { width: size, height: size }, containerAnimatedStyle]}
    >
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`Living voice orb, current state ${voiceState}`}
        accessibilityHint="Tap to cycle voice mode state"
        accessibilityValue={{ text: voiceState }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        onLongPress={
          onLongPress
            ? () => {
                void triggerLightHaptic();
                onLongPress();
              }
            : undefined
        }
        delayLongPress={700}
        style={styles.pressable}
      >
        <Animated.View
          style={[styles.canvasHolder, orbVisualAnimatedStyle]}
          pointerEvents="none"
        >
          <SkiaOrbSurface
            size={size}
            time={time}
            speed={speed}
            wobble={wobble}
            lobes={lobes}
            swirl={swirl}
            halo={halo}
            radiusScale={radiusScale}
            ringPulse={ringPulse}
            amplitude={effectiveAmplitude}
            ripple={ripple}
            rippleOriginX={rippleOriginX}
            rippleOriginY={rippleOriginY}
            coreColor={coreColor}
            midColor={midColor}
            tealColor={tealColor}
            haloColor={haloColor}
          />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressable: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasHolder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
