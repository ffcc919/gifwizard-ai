import type { GifSettings } from '../types';

type FilterSettings = Pick<
  GifSettings,
  'brightness' | 'contrast' | 'saturation' | 'hueRotate' | 'blur' | 'grayscale' | 'sepia' | 'invert'
>;

export function buildCanvasFilterString(settings: FilterSettings): string {
  let filters = `brightness(${settings.brightness}%) contrast(${settings.contrast}%)`;
  filters += ` saturate(${settings.saturation}%)`;
  filters += ` hue-rotate(${settings.hueRotate}deg)`;

  if (settings.blur > 0) {
    filters += ` blur(${settings.blur}px)`;
  }
  if (settings.grayscale > 0) {
    filters += ` grayscale(${settings.grayscale}%)`;
  }
  if (settings.sepia > 0) {
    filters += ` sepia(${settings.sepia}%)`;
  }
  if (settings.invert > 0) {
    filters += ` invert(${settings.invert}%)`;
  }

  return filters;
}
