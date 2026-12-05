import { BreedFilters, BreedSummary } from '../types/breed';
import {
  buildGroupedListItems,
  countActiveFilters,
  filterBreedSummaries,
} from '../utils/breedFiltering';

const makeBreed = (overrides: Partial<BreedSummary>): BreedSummary => ({
  id: 'id-1',
  name: 'Golden Retriever',
  otherNames: ['Yellow Retriever'],
  groupId: 'grp-sporting',
  groupName: 'Sporting Group',
  sizeBand: 'large',
  coatLength: 'medium',
  coatType: 'double',
  hypoallergenic: false,
  primaryThumbUrl: null,
  primaryImageId: null,
  temperamentPreview: ['friendly', 'devoted'],
  traits: {
    energy: 4,
    barking: 2,
    drooling: 2,
    grooming: 3,
    shedding: 4,
    trainability: 5,
    good_with_dogs: 5,
    exercise_minutes: 60,
    apartment_friendly: 3,
    good_with_children: 5,
    good_with_strangers: 5,
    temperament: ['friendly', 'devoted'],
  },
  updatedAt: 1,
  ...overrides,
});

const SAMPLE_BREEDS: BreedSummary[] = [
  makeBreed({ id: 'b1', name: 'Golden Retriever' }),
  makeBreed({
    id: 'b2',
    name: 'Affenpinscher',
    otherNames: ['Monkey Terrier'],
    groupId: 'grp-toy',
    groupName: 'Toy Group',
    sizeBand: 'small',
    coatLength: 'short',
    coatType: 'wire',
    hypoallergenic: true,
    traits: {
      ...makeBreed({}).traits,
      good_with_children: 3,
      good_with_dogs: 3,
    },
  }),
  makeBreed({
    id: 'b3',
    name: 'Border Collie',
    otherNames: [],
    groupId: 'grp-herding',
    groupName: 'Herding Group',
    sizeBand: 'medium',
    coatLength: 'medium',
    coatType: 'double',
    hypoallergenic: false,
    traits: {
      ...makeBreed({}).traits,
      energy: 5,
      good_with_children: 4,
    },
  }),
];

const EMPTY_FILTERS: BreedFilters = {
  searchQuery: '',
  groupIds: [],
  sizeBands: [],
  coatLengths: [],
  hypoallergenic: null,
  traitThresholds: {},
};

describe('breedFiltering', () => {
  it('searches across both name and other_names case-insensitively', () => {
    const res = filterBreedSummaries(SAMPLE_BREEDS, {
      ...EMPTY_FILTERS,
      searchQuery: 'monkey terrier',
    });
    expect(res.map(b => b.id)).toEqual(['b2']);
  });

  it('applies multi-select group, size, coat, hypoallergenic, and trait thresholds together', () => {
    const filters: BreedFilters = {
      searchQuery: '',
      groupIds: ['grp-sporting', 'grp-herding'],
      sizeBands: ['large', 'medium'],
      coatLengths: ['medium'],
      hypoallergenic: false,
      traitThresholds: { good_with_children: 5 },
    };
    const res = filterBreedSummaries(SAMPLE_BREEDS, filters);
    expect(res.map(b => b.id)).toEqual(['b1']);
    expect(countActiveFilters(filters)).toBe(7);
  });

  it('builds grouped list items sorted by group name and breed name', () => {
    const items = buildGroupedListItems(SAMPLE_BREEDS);
    expect(items.map(i => (i.type === 'header' ? i.groupName : i.breedId))).toEqual([
      'Herding Group',
      'b3',
      'Sporting Group',
      'b1',
      'Toy Group',
      'b2',
    ]);
  });
});
