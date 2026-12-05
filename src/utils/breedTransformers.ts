import {
  DogApiBreedDto,
  DogApiGroupDto,
  DogApiRangeDto,
} from '../types/api';
import {
  BreedDetail,
  BreedGroup,
  BreedImage,
  BreedSummary,
  BreedTraits,
  CoatLengthFilter,
  NumericRange,
  SizeBand,
} from '../types/breed';

const DEFAULT_TRAITS: BreedTraits = {
  energy: 3,
  barking: 3,
  drooling: 1,
  grooming: 3,
  shedding: 3,
  trainability: 3,
  good_with_dogs: 3,
  exercise_minutes: 45,
  apartment_friendly: 3,
  good_with_children: 3,
  good_with_strangers: 3,
  temperament: [],
};

function rangeMidpoint(range: DogApiRangeDto | null): number | null {
  if (!range) {
    return null;
  }
  return (range.min + range.max) / 2;
}

/**
 * Derives a consistent size bucket from male/female adult weight (kg),
 * falling back to height (cm) if weight is unavailable.
 */
export function deriveSizeBand(
  maleWeight: DogApiRangeDto | null,
  femaleWeight: DogApiRangeDto | null,
  maleHeight: DogApiRangeDto | null,
  femaleHeight: DogApiRangeDto | null,
): SizeBand {
  const weights = [rangeMidpoint(maleWeight), rangeMidpoint(femaleWeight)].filter(
    (v): v is number => v !== null && v > 0,
  );
  if (weights.length > 0) {
    const avgWeight = weights.reduce((acc, n) => acc + n, 0) / weights.length;
    if (avgWeight < 10) {
      return 'small';
    }
    if (avgWeight < 25) {
      return 'medium';
    }
    if (avgWeight < 45) {
      return 'large';
    }
    return 'giant';
  }

  const heights = [rangeMidpoint(maleHeight), rangeMidpoint(femaleHeight)].filter(
    (v): v is number => v !== null && v > 0,
  );
  if (heights.length > 0) {
    const avgHeight = heights.reduce((acc, n) => acc + n, 0) / heights.length;
    if (avgHeight < 35) {
      return 'small';
    }
    if (avgHeight < 55) {
      return 'medium';
    }
    if (avgHeight < 70) {
      return 'large';
    }
    return 'giant';
  }

  return 'medium';
}

/**
 * Dog API v2 encodes "short"|"medium"|"long"|"hairless" in coat.length,
 * while "wire" lives in coat.type. Match both fields uniformly.
 */
export function matchesCoatFilter(
  coatLength: string | null,
  coatType: string | null,
  selected: CoatLengthFilter[],
): boolean {
  if (selected.length === 0) {
    return true;
  }
  const normLength = coatLength?.toLowerCase().trim() ?? '';
  const normType = coatType?.toLowerCase().trim() ?? '';
  return selected.some(
    target => normLength === target || normType === target,
  );
}

export function transformGroupDto(dto: DogApiGroupDto): BreedGroup {
  return {
    id: dto.id,
    name: dto.attributes.name,
    breedCount: dto.relationships.breeds.data.length,
  };
}

export function transformBreedDto(
  dto: DogApiBreedDto,
  groupNameById: ReadonlyMap<string, string>,
  updatedAt = Date.now(),
): BreedDetail {
  const { attributes, relationships } = dto;
  const groupId = relationships.group.data?.id ?? 'ungrouped';
  const groupName = groupNameById.get(groupId) ?? 'Other Breeds';

  const traits: BreedTraits = attributes.traits
    ? {
        energy: attributes.traits.energy,
        barking: attributes.traits.barking,
        drooling: attributes.traits.drooling,
        grooming: attributes.traits.grooming,
        shedding: attributes.traits.shedding,
        trainability: attributes.traits.trainability,
        good_with_dogs: attributes.traits.good_with_dogs,
        exercise_minutes: attributes.traits.exercise_minutes,
        apartment_friendly: attributes.traits.apartment_friendly,
        good_with_children: attributes.traits.good_with_children,
        good_with_strangers: attributes.traits.good_with_strangers,
        temperament: attributes.traits.temperament,
      }
    : DEFAULT_TRAITS;

  const images: BreedImage[] = attributes.images.map(img => ({
    id: img.id,
    url: img.url,
    thumb: img.thumb,
    medium: img.medium,
    large: img.large,
    attribution: {
      author: img.attribution.author,
      license: img.attribution.license,
      licenseUrl: img.attribution.license_url,
      source: img.attribution.source,
      sourceUrl: img.attribution.source_url,
    },
  }));

  const primaryImage = images[0] ?? null;

  return {
    id: dto.id,
    name: attributes.name,
    otherNames: attributes.other_names,
    groupId,
    groupName,
    sizeBand: deriveSizeBand(
      attributes.male_weight,
      attributes.female_weight,
      attributes.male_height,
      attributes.female_height,
    ),
    coatLength: attributes.coat?.length ?? null,
    coatType: attributes.coat?.type ?? null,
    hypoallergenic: attributes.hypoallergenic,
    primaryThumbUrl: primaryImage?.thumb ?? null,
    primaryImageId: primaryImage?.id ?? null,
    temperamentPreview: traits.temperament.slice(0, 3),
    traits,
    updatedAt,
    description: attributes.description,
    life: attributes.life,
    maleWeight: attributes.male_weight,
    femaleWeight: attributes.female_weight,
    maleHeight: attributes.male_height,
    femaleHeight: attributes.female_height,
    origin: attributes.origin,
    coat: attributes.coat
      ? {
          type: attributes.coat.type,
          length: attributes.coat.length,
          colors: attributes.coat.colors,
        }
      : null,
    recognizedBy: attributes.recognized_by,
    sources: attributes.sources,
    images,
  };
}

export function toBreedSummary(detail: BreedDetail): BreedSummary {
  return {
    id: detail.id,
    name: detail.name,
    otherNames: detail.otherNames,
    groupId: detail.groupId,
    groupName: detail.groupName,
    sizeBand: detail.sizeBand,
    coatLength: detail.coatLength,
    coatType: detail.coatType,
    hypoallergenic: detail.hypoallergenic,
    primaryThumbUrl: detail.primaryThumbUrl,
    primaryImageId: detail.primaryImageId,
    temperamentPreview: detail.temperamentPreview,
    traits: detail.traits,
    updatedAt: detail.updatedAt,
  };
}

export function formatRange(range: NumericRange | null, unit: string): string {
  if (!range) {
    return 'Not specified';
  }
  if (range.min === range.max) {
    return `${range.min} ${unit}`;
  }
  return `${range.min}–${range.max} ${unit}`;
}

export function formatRelativeTime(
  timestampMs: number | null,
  nowMs = Date.now(),
): string {
  if (!timestampMs) {
    return 'Never synced';
  }
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) {
    return 'Last synced just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `Last synced ${diffMin} ${diffMin === 1 ? 'minute' : 'minutes'} ago`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return `Last synced ${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `Last synced ${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
}
