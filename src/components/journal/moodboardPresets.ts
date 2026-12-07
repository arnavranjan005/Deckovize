import { ImageSourcePropType } from 'react-native';
import { CanvasCardTint, CanvasItem } from '../../types/app';

export interface MoodboardPreset {
  id: string;
  title: string;
  defaultCaption: string;
  recommendedTint: CanvasCardTint;
  source: ImageSourcePropType;
}

export const MOODBOARD_PRESETS: readonly MoodboardPreset[] = [
  {
    id: 'alabaster-arch',
    title: 'Alabaster Archway',
    defaultCaption: 'Sunlit plaster & sea-glass rim through arched threshold',
    recommendedTint: 'porcelain',
    source: require('../../../assets/moodboard/alabaster-arch.png'),
  },
  {
    id: 'seaglass-horizon',
    title: 'Sea-Glass Horizon',
    defaultCaption: 'Translucent coastal mist anchored by midnight navy ripples',
    recommendedTint: 'teal',
    source: require('../../../assets/moodboard/seaglass-horizon.png'),
  },
  {
    id: 'navy-linen',
    title: 'Midnight Linen Study',
    defaultCaption: 'Tactile woven indigo paired with a warm ambient orb glow',
    recommendedTint: 'navy',
    source: require('../../../assets/moodboard/navy-linen.png'),
  },
];

export function getMoodboardPresetById(presetId?: string): MoodboardPreset | undefined {
  if (!presetId) return undefined;
  return MOODBOARD_PRESETS.find((preset) => preset.id === presetId);
}

export function resolveCardImageSource(item: Pick<CanvasItem, 'presetId' | 'imageUri'>): ImageSourcePropType | null {
  const preset = getMoodboardPresetById(item.presetId);
  if (preset) {
    return preset.source;
  }
  if (item.imageUri) {
    return { uri: item.imageUri };
  }
  return null;
}
