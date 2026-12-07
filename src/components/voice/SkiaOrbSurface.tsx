import React from 'react';
import { SkiaOrbCanvas, SkiaOrbCanvasProps } from './SkiaOrbCanvas';

export const SkiaOrbSurface: React.FC<SkiaOrbCanvasProps> = (props) => {
  return <SkiaOrbCanvas {...props} />;
};
