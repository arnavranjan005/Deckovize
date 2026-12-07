import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radii, shadows } from '../../theme/tokens';

export type GlassVariant = 'default' | 'elevated' | 'navyTint' | 'tealWash';

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  variant?: GlassVariant;
  intensity?: number;
  borderRadius?: number;
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

const VARIANT_GRADIENTS: Record<GlassVariant, readonly [string, string]> = {
  default: ['rgba(255, 255, 255, 0.76)', 'rgba(244, 249, 253, 0.56)'],
  elevated: ['rgba(255, 255, 255, 0.90)', 'rgba(246, 250, 254, 0.72)'],
  navyTint: ['rgba(235, 242, 250, 0.78)', 'rgba(222, 234, 247, 0.58)'],
  tealWash: ['rgba(235, 251, 252, 0.80)', 'rgba(218, 246, 248, 0.58)'],
};

const VARIANT_ANDROID_BG: Record<GlassVariant, string> = {
  default: colors.glassFallbackAndroid,
  elevated: 'rgba(255, 255, 255, 0.94)',
  navyTint: 'rgba(232, 240, 249, 0.92)',
  tealWash: 'rgba(230, 250, 252, 0.92)',
};

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  variant = 'default',
  intensity = 52,
  borderRadius = radii.card,
  fill = false,
  style,
  contentStyle,
  testID,
}) => {
  const isAndroid = Platform.OS === 'android';

  return (
    <View
      testID={testID}
      style={[
        shadows.glass,
        {
          borderRadius,
          backgroundColor: isAndroid ? VARIANT_ANDROID_BG[variant] : 'transparent',
        },
        style,
      ]}
    >
      <View
        testID={testID ? `${testID}-clip` : undefined}
        style={[styles.innerClip, fill && styles.fillLayer, { borderRadius }]}
      >
        {!isAndroid ? (
          <BlurView
            intensity={intensity}
            tint="light"
            style={[StyleSheet.absoluteFill, { borderRadius }]}
          />
        ) : null}

        <LinearGradient
          colors={VARIANT_GRADIENTS[variant]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.gradientLayer,
            fill && styles.fillLayer,
            { borderRadius },
            contentStyle,
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.specularRim,
              {
                borderRadius,
                borderColor:
                  variant === 'tealWash'
                    ? 'rgba(140, 238, 242, 0.65)'
                    : colors.glassBorder,
              },
            ]}
          />
          {children}
        </LinearGradient>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  innerClip: {
    overflow: 'hidden',
  },
  gradientLayer: {
    overflow: 'hidden',
  },
  fillLayer: {
    flex: 1,
  },
  specularRim: {
    borderWidth: 1,
    borderTopColor: colors.glassInnerHighlight,
  },
});
