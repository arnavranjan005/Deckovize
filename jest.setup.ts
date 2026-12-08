jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');

  const createChainableGesture = () => {
    const gesture: any = {};
    const methods = [
      'activeOffsetY',
      'activeOffsetX',
      'failOffsetY',
      'failOffsetX',
      'minDistance',
      'maxPointers',
      'simultaneousWithExternalGesture',
      'onBegin',
      'enabled',
      'onStart',
      'onUpdate',
      'onEnd',
      'onFinalize',
      'onTouchesDown',
      'onTouchesUp',
      'runOnJS',
    ];
    for (const method of methods) {
      gesture[method] = jest.fn(() => gesture);
    }
    return gesture;
  };

  return {
    GestureHandlerRootView: ({ children, ...props }: any) =>
      React.createElement(View, props, children),
    GestureDetector: ({ children }: any) => React.createElement(React.Fragment, null, children),
    Gesture: {
      Pan: () => createChainableGesture(),
      Tap: () => createChainableGesture(),
      Pinch: () => createChainableGesture(),
      Native: () => createChainableGesture(),
      Simultaneous: (...gestures: any[]) => gestures[0] ?? createChainableGesture(),
    },
    State: {},
    Directions: {},
  };
});

jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  Reanimated.default.call = () => {};
  return Reanimated;
});

jest.mock('@shopify/react-native-skia', () => {
  const React = require('react');
  const { View } = require('react-native');
  const PassThrough = ({ children, ...props }: any) =>
    React.createElement(View, props, children);

  return {
    Canvas: PassThrough,
    Fill: PassThrough,
    Group: PassThrough,
    Circle: PassThrough,
    BlurMask: PassThrough,
    Shader: PassThrough,
    RadialGradient: PassThrough,
    LinearGradient: PassThrough,
    vec: (x: number, y: number) => ({ x, y }),
    Skia: {
      RuntimeEffect: {
        Make: jest.fn((source: string) => ({
          source: () => source,
          makeShader: jest.fn(() => ({})),
          dispose: jest.fn(),
        })),
      },
      Color: jest.fn((color: string) => color),
    },
  };
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
}));

jest.mock('expo-blur', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    BlurView: ({ children, ...props }: any) => React.createElement(View, props, children),
  };
});

jest.mock('expo-linear-gradient', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LinearGradient: ({ children, ...props }: any) =>
      React.createElement(View, props, children),
  };
});

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(() =>
    Promise.resolve({ granted: true, status: 'granted', canAskAgain: true, expires: 'never' })
  ),
  launchImageLibraryAsync: jest.fn(() =>
    Promise.resolve({ canceled: true, assets: null })
  ),
}));
