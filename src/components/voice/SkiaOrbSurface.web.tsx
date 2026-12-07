import React from 'react';
import { StyleSheet, View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { SkiaOrbCanvasProps } from './SkiaOrbCanvas';
import { colors, radii, shadows } from '../../theme/tokens';

const WebOrbFallback: React.FC<{ size: number }> = ({ size }) => (
  <View
    testID="globular-orb-web-fallback"
    style={[
      styles.fallbackWrap,
      {
        width: size,
        height: size,
      },
    ]}
  >
    <View
      style={[
        styles.halo,
        {
          width: size * 0.78,
          height: size * 0.78,
        },
      ]}
    />
    <View
      style={[
        styles.core,
        {
          width: size * 0.58,
          height: size * 0.58,
        },
      ]}
    />
  </View>
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class SkiaWebErrorBoundary extends React.Component<
  { size: number; children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <WebOrbFallback size={this.props.size} />;
    }
    return this.props.children;
  }
}

export const SkiaOrbSurface: React.FC<SkiaOrbCanvasProps> = (props) => {
  return (
    <SkiaWebErrorBoundary size={props.size}>
      <WithSkiaWeb
        opts={{ locateFile: (file: string) => `/${file}` }}
        fallback={<WebOrbFallback size={props.size} />}
        getComponent={async () => {
          const mod = await import('./SkiaOrbCanvas');
          return { default: mod.SkiaOrbCanvas };
        }}
        componentProps={props}
      />
    </SkiaWebErrorBoundary>
  );
};

const styles = StyleSheet.create({
  fallbackWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    borderRadius: radii.pill,
    backgroundColor: colors.tealHalo,
  },
  core: {
    borderRadius: radii.pill,
    backgroundColor: colors.navySecondary,
    borderWidth: 2,
    borderColor: colors.tealGlow,
    ...shadows.tealGlow,
  },
});
