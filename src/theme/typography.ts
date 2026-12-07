import { Platform, TextStyle } from 'react-native';

export const fontFamilies = {
  sansRegular: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  serifRegular: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
} as const;

const fallbackSans = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'system-ui, -apple-system, sans-serif',
});

const fallbackSerif = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia, serif',
});

export function resolveFontFamily(
  preferred: keyof typeof fontFamilies,
  fontsLoaded = true
): string {
  if (fontsLoaded) {
    return fontFamilies[preferred];
  }
  return preferred.startsWith('serif')
    ? (fallbackSerif ?? 'serif')
    : (fallbackSans ?? 'sans-serif');
}

const androidTextFix: TextStyle =
  Platform.OS === 'android' ? { includeFontPadding: false } : {};

export const typography: Record<
  | 'editorialTitle'
  | 'editorialQuote'
  | 'editorialDate'
  | 'heading'
  | 'body'
  | 'bodyMedium'
  | 'label'
  | 'caption'
  | 'button',
  TextStyle
> = {
  editorialTitle: {
    fontFamily: fontFamilies.serifRegular,
    fontSize: 34,
    lineHeight: 42,
    ...(Platform.OS === 'ios' ? { letterSpacing: -0.3 } : {}),
    ...androidTextFix,
  },
  editorialQuote: {
    fontFamily: fontFamilies.serifItalic,
    fontSize: 22,
    lineHeight: 30,
    ...androidTextFix,
  },
  editorialDate: {
    fontFamily: fontFamilies.serifRegular,
    fontSize: 18,
    lineHeight: 24,
    ...androidTextFix,
  },
  heading: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 20,
    lineHeight: 26,
    ...androidTextFix,
  },
  body: {
    fontFamily: fontFamilies.sansRegular,
    fontSize: 15,
    lineHeight: 22,
    ...androidTextFix,
  },
  bodyMedium: {
    fontFamily: fontFamilies.sansMedium,
    fontSize: 15,
    lineHeight: 22,
    ...androidTextFix,
  },
  label: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    ...androidTextFix,
  },
  caption: {
    fontFamily: fontFamilies.sansRegular,
    fontSize: 13,
    lineHeight: 18,
    ...androidTextFix,
  },
  button: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
    ...androidTextFix,
  },
};
