import {
  DogApiBreedDto,
  DogApiCoatDto,
  DogApiGroupDto,
  DogApiGroupsResponse,
  DogApiImageAttributionDto,
  DogApiImageDto,
  DogApiOriginDto,
  DogApiPaginatedBreedsResponse,
  DogApiPaginationMeta,
  DogApiRangeDto,
  DogApiSingleBreedResponse,
  DogApiSourceDto,
  DogApiTraitsDto,
} from '../types/api';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
}

export function asFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function parseRangeDto(value: unknown): DogApiRangeDto | null {
  if (!isRecord(value)) {
    return null;
  }
  const min = value.min;
  const max = value.max;
  if (
    typeof min !== 'number' ||
    !Number.isFinite(min) ||
    typeof max !== 'number' ||
    !Number.isFinite(max)
  ) {
    return null;
  }
  return { min, max };
}

export function parseOriginDto(value: unknown): DogApiOriginDto | null {
  if (!isRecord(value)) {
    return null;
  }
  return {
    era: asNullableString(value.era),
    region: asNullableString(value.region),
    country: asNullableString(value.country),
  };
}

export function parseCoatDto(value: unknown): DogApiCoatDto | null {
  if (!isRecord(value)) {
    return null;
  }
  return {
    type: asNullableString(value.type),
    length: asNullableString(value.length),
    colors: asStringArray(value.colors),
  };
}

export function parseTraitsDto(value: unknown): DogApiTraitsDto | null {
  if (!isRecord(value)) {
    return null;
  }
  return {
    energy: asFiniteNumber(value.energy, 3),
    barking: asFiniteNumber(value.barking, 3),
    drooling: asFiniteNumber(value.drooling, 1),
    grooming: asFiniteNumber(value.grooming, 3),
    shedding: asFiniteNumber(value.shedding, 3),
    temperament: asStringArray(value.temperament),
    trainability: asFiniteNumber(value.trainability, 3),
    good_with_dogs: asFiniteNumber(value.good_with_dogs, 3),
    exercise_minutes: asFiniteNumber(value.exercise_minutes, 45),
    apartment_friendly: asFiniteNumber(value.apartment_friendly, 3),
    good_with_children: asFiniteNumber(value.good_with_children, 3),
    good_with_strangers: asFiniteNumber(value.good_with_strangers, 3),
  };
}

function parseImageAttribution(value: unknown): DogApiImageAttributionDto {
  if (!isRecord(value)) {
    return {
      author: null,
      license: null,
      license_url: null,
      source: null,
      source_url: null,
    };
  }
  return {
    author: asNullableString(value.author),
    license: asNullableString(value.license),
    license_url: asNullableString(value.license_url),
    source: asNullableString(value.source),
    source_url: asNullableString(value.source_url),
  };
}

function parseImageDto(value: unknown): DogApiImageDto | null {
  if (!isRecord(value) || !isNonEmptyString(value.id)) {
    return null;
  }
  const url = asNullableString(value.url) ?? asNullableString(value.large);
  if (!url) {
    return null;
  }
  const thumb = asNullableString(value.thumb) ?? url;
  const medium = asNullableString(value.medium) ?? url;
  const large = asNullableString(value.large) ?? url;

  return {
    id: value.id,
    url,
    thumb,
    medium,
    large,
    attribution: parseImageAttribution(value.attribution),
  };
}

function parseSourceDto(value: unknown): DogApiSourceDto | null {
  if (!isRecord(value) || !isNonEmptyString(value.url)) {
    return null;
  }
  return {
    url: value.url,
    title: asNullableString(value.title) ?? value.url,
  };
}

export function parseBreedDto(value: unknown): DogApiBreedDto | null {
  if (!isRecord(value) || !isNonEmptyString(value.id)) {
    return null;
  }
  if (!isRecord(value.attributes) || !isNonEmptyString(value.attributes.name)) {
    return null;
  }

  const attrs = value.attributes;
  const breedName = typeof attrs.name === 'string' ? attrs.name.trim() : '';
  const imagesRaw = Array.isArray(attrs.images) ? attrs.images : [];
  const sourcesRaw = Array.isArray(attrs.sources) ? attrs.sources : [];

  let groupData: { id: string; type: 'group' } | null = null;
  if (
    isRecord(value.relationships) &&
    isRecord(value.relationships.group) &&
    isRecord(value.relationships.group.data) &&
    isNonEmptyString(value.relationships.group.data.id)
  ) {
    groupData = {
      id: value.relationships.group.data.id,
      type: 'group',
    };
  }

  return {
    id: value.id,
    type: 'breed',
    attributes: {
      name: breedName,
      description:
        typeof attrs.description === 'string' ? attrs.description.trim() : '',
      life: parseRangeDto(attrs.life),
      male_weight: parseRangeDto(attrs.male_weight),
      female_weight: parseRangeDto(attrs.female_weight),
      male_height: parseRangeDto(attrs.male_height),
      female_height: parseRangeDto(attrs.female_height),
      hypoallergenic: Boolean(attrs.hypoallergenic),
      origin: parseOriginDto(attrs.origin),
      coat: parseCoatDto(attrs.coat),
      traits: parseTraitsDto(attrs.traits),
      other_names: asStringArray(attrs.other_names),
      recognized_by: asStringArray(attrs.recognized_by),
      sources: sourcesRaw
        .map(parseSourceDto)
        .filter((s): s is DogApiSourceDto => s !== null),
      images: imagesRaw
        .map(parseImageDto)
        .filter((img): img is DogApiImageDto => img !== null),
    },
    relationships: {
      group: { data: groupData },
    },
  };
}

export function parseGroupDto(value: unknown): DogApiGroupDto | null {
  if (!isRecord(value) || !isNonEmptyString(value.id)) {
    return null;
  }
  if (!isRecord(value.attributes) || !isNonEmptyString(value.attributes.name)) {
    return null;
  }

  const breedRefs: Array<{ id: string; type: 'breed' }> = [];
  if (
    isRecord(value.relationships) &&
    isRecord(value.relationships.breeds) &&
    Array.isArray(value.relationships.breeds.data)
  ) {
    for (const item of value.relationships.breeds.data) {
      if (isRecord(item) && isNonEmptyString(item.id)) {
        breedRefs.push({ id: item.id, type: 'breed' });
      }
    }
  }

  return {
    id: value.id,
    type: 'group',
    attributes: { name: value.attributes.name.trim() },
    relationships: { breeds: { data: breedRefs } },
  };
}

export function parsePaginatedBreedsResponse(
  raw: unknown,
): DogApiPaginatedBreedsResponse | null {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    return null;
  }

  const data = raw.data
    .map(parseBreedDto)
    .filter((b): b is DogApiBreedDto => b !== null);

  let pagination: DogApiPaginationMeta = {
    current: 1,
    next: null,
    last: 1,
    records: data.length,
  };

  if (isRecord(raw.meta) && isRecord(raw.meta.pagination)) {
    const p = raw.meta.pagination;
    pagination = {
      current: asFiniteNumber(p.current, 1),
      next:
        typeof p.next === 'number' && Number.isFinite(p.next) ? p.next : null,
      last: asFiniteNumber(p.last, 1),
      records: asFiniteNumber(p.records, data.length),
    };
  }

  return {
    data,
    meta: { pagination },
  };
}

export function parseSingleBreedResponse(
  raw: unknown,
): DogApiSingleBreedResponse | null {
  if (!isRecord(raw)) {
    return null;
  }
  const breed = parseBreedDto(raw.data);
  return breed ? { data: breed } : null;
}

export function parseGroupsResponse(raw: unknown): DogApiGroupsResponse | null {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    return null;
  }
  const data = raw.data
    .map(parseGroupDto)
    .filter((g): g is DogApiGroupDto => g !== null);
  return { data };
}
