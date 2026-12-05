import { SizeBand } from '../types/breed';

const SIZE_BADGE_LABELS: Record<SizeBand, string> = {
  small: 'S',
  medium: 'M',
  large: 'L',
  giant: 'XL',
};

export function getBreedMonogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'DG';
  }
  if (parts.length === 1) {
    return (parts[0] ?? 'DG').slice(0, 2).toUpperCase();
  }
  const first = parts[0]?.charAt(0) ?? 'D';
  const second = parts[1]?.charAt(0) ?? 'G';
  return `${first}${second}`.toUpperCase();
}

export function getSizeBadgeShortLabel(sizeBand: SizeBand): string {
  return SIZE_BADGE_LABELS[sizeBand];
}
