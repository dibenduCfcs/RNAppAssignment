import {
  BreedFilters,
  BreedListItem,
  BreedSummary,
  FilterableTraitKey,
} from '../types/breed';
import { matchesCoatFilter } from './breedTransformers';

export function matchesSearchQuery(
  breed: BreedSummary,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) {
    return true;
  }
  if (breed.name.toLowerCase().includes(normalizedQuery)) {
    return true;
  }
  return breed.otherNames.some(alias =>
    alias.toLowerCase().includes(normalizedQuery),
  );
}

export function matchesTraitThresholds(
  breed: BreedSummary,
  thresholds: Partial<Record<FilterableTraitKey, number>>,
): boolean {
  const entries = Object.entries(thresholds) as Array<
    [FilterableTraitKey, number | undefined]
  >;
  for (const [key, minScore] of entries) {
    if (typeof minScore === 'number' && breed.traits[key] < minScore) {
      return false;
    }
  }
  return true;
}

export function filterBreedSummaries(
  breeds: readonly BreedSummary[],
  filters: BreedFilters,
): BreedSummary[] {
  const normalizedQuery = filters.searchQuery.trim().toLowerCase();
  const groupSet =
    filters.groupIds.length > 0 ? new Set(filters.groupIds) : null;
  const sizeSet =
    filters.sizeBands.length > 0 ? new Set(filters.sizeBands) : null;

  return breeds.filter(breed => {
    if (!matchesSearchQuery(breed, normalizedQuery)) {
      return false;
    }
    if (groupSet && !groupSet.has(breed.groupId)) {
      return false;
    }
    if (sizeSet && !sizeSet.has(breed.sizeBand)) {
      return false;
    }
    if (
      !matchesCoatFilter(
        breed.coatLength,
        breed.coatType,
        filters.coatLengths,
      )
    ) {
      return false;
    }
    if (
      filters.hypoallergenic !== null &&
      breed.hypoallergenic !== filters.hypoallergenic
    ) {
      return false;
    }
    if (!matchesTraitThresholds(breed, filters.traitThresholds)) {
      return false;
    }
    return true;
  });
}

/**
 * Flattens filtered breeds into grouped FlashList items with sticky group headers.
 * Sorted alphabetically by group name and then by breed name.
 */
export function buildGroupedListItems(
  breeds: readonly BreedSummary[],
): BreedListItem[] {
  const buckets = new Map<string, { groupName: string; items: BreedSummary[] }>();

  for (const breed of breeds) {
    const existing = buckets.get(breed.groupId);
    if (existing) {
      existing.items.push(breed);
    } else {
      buckets.set(breed.groupId, {
        groupName: breed.groupName,
        items: [breed],
      });
    }
  }

  const sortedGroups = Array.from(buckets.entries()).sort((a, b) =>
    a[1].groupName.localeCompare(b[1].groupName),
  );

  const flatItems: BreedListItem[] = [];
  for (const [groupId, bucket] of sortedGroups) {
    const sortedBreeds = bucket.items.sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    flatItems.push({
      type: 'header',
      id: `header-${groupId}`,
      groupId,
      groupName: bucket.groupName,
      count: sortedBreeds.length,
    });
    for (const breed of sortedBreeds) {
      flatItems.push({
        type: 'breed',
        id: `breed-${breed.id}`,
        breedId: breed.id,
      });
    }
  }

  return flatItems;
}

export function countActiveFilters(filters: BreedFilters): number {
  let count = 0;
  count += filters.groupIds.length;
  count += filters.sizeBands.length;
  count += filters.coatLengths.length;
  if (filters.hypoallergenic !== null) {
    count += 1;
  }
  for (const val of Object.values(filters.traitThresholds)) {
    if (typeof val === 'number' && val > 1) {
      count += 1;
    }
  }
  return count;
}
