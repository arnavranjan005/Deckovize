import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors, radii, shadows, spacing, springs } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { triggerLightHaptic } from '../../utils/haptics';

export type TactileButtonVariant = 'navy' | 'glass' | 'tealChip';

export interface TactileButtonProps {
  label?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  variant?: TactileButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

export const TactileButton: React.FC<TactileButtonProps> = ({
  label,
  children,
  onPress,
  variant = 'glass',
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
  testID,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (disabled) return;
    scale.value = withSpring(0.96, springs.tactile);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, springs.tactile);
  };

  const handlePress = () => {
    if (disabled) return;
    void triggerLightHaptic();
    onPress?.();
  };

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        style={[
          styles.base,
          variant === 'navy' && styles.navy,
          variant === 'glass' && styles.glass,
          variant === 'tealChip' && styles.tealChip,
          disabled && styles.disabled,
        ]}
      >
        {children ?? (
          <Text
            style={[
              typography.button,
              variant === 'navy' ? styles.textLight : styles.textNavy,
              styles.labelText,
              textStyle,
            ]}
          >
            {label}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  labelText: {
    textAlign: 'center',
    flexShrink: 1,
  },
  navy: {
    backgroundColor: colors.navyPrimary,
    ...shadows.glass,
  },
  glass: {
    backgroundColor: colors.glassSurfaceStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    ...shadows.glass,
  },
  tealChip: {
    backgroundColor: colors.tealWash,
    borderWidth: 1,
    borderColor: 'rgba(43, 184, 196, 0.35)',
  },
  disabled: {
    opacity: 0.48,
  },
  textLight: {
    color: colors.white,
  },
  textNavy: {
    color: colors.navyPrimary,
  },
});
