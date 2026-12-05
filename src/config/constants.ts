import {
  CoatLengthFilter,
  FilterableTraitKey,
  NumericTraitKey,
  SizeBand,
} from '../types/breed';

export interface TraitDescriptor {
  key: NumericTraitKey;
  label: string;
  maxValue: number;
  unit?: string;
  lowLabel: string;
  highLabel: string;
}

export const TRAIT_DESCRIPTORS: readonly TraitDescriptor[] = [
  {
    key: 'energy',
    label: 'Energy Level',
    maxValue: 5,
    lowLabel: 'Calm',
    highLabel: 'Very Active',
  },
  {
    key: 'exercise_minutes',
    label: 'Daily Exercise',
    maxValue: 120,
    unit: 'min/day',
    lowLabel: '20 min',
    highLabel: '120 min',
  },
  {
    key: 'trainability',
    label: 'Trainability',
    maxValue: 5,
    lowLabel: 'Independent',
    highLabel: 'Eager to Please',
  },
  {
    key: 'apartment_friendly',
    label: 'Apartment Friendly',
    maxValue: 5,
    lowLabel: 'Needs Yard',
    highLabel: 'Ideal for Flats',
  },
  {
    key: 'good_with_children',
    label: 'Good with Children',
    maxValue: 5,
    lowLabel: 'Supervised',
    highLabel: 'Very Gentle',
  },
  {
    key: 'good_with_dogs',
    label: 'Good with Dogs',
    maxValue: 5,
    lowLabel: 'Selective',
    highLabel: 'Very Social',
  },
  {
    key: 'good_with_strangers',
    label: 'Good with Strangers',
    maxValue: 5,
    lowLabel: 'Aloof',
    highLabel: 'Welcoming',
  },
  {
    key: 'barking',
    label: 'Barking Tendency',
    maxValue: 5,
    lowLabel: 'Quiet',
    highLabel: 'Vocal',
  },
  {
    key: 'shedding',
    label: 'Shedding',
    maxValue: 5,
    lowLabel: 'Minimal',
    highLabel: 'Heavy',
  },
  {
    key: 'grooming',
    label: 'Grooming Needs',
    maxValue: 5,
    lowLabel: 'Low',
    highLabel: 'Daily Care',
  },
  {
    key: 'drooling',
    label: 'Drooling',
    maxValue: 5,
    lowLabel: 'Dry Mouth',
    highLabel: 'Heavy',
  },
] as const;

export const SIZE_BAND_OPTIONS: ReadonlyArray<{
  key: SizeBand;
  label: string;
  rangeLabel: string;
}> = [
  { key: 'small', label: 'Small', rangeLabel: '< 10 kg' },
  { key: 'medium', label: 'Medium', rangeLabel: '10–24 kg' },
  { key: 'large', label: 'Large', rangeLabel: '25–44 kg' },
  { key: 'giant', label: 'Giant', rangeLabel: '45+ kg' },
];

export const COAT_LENGTH_OPTIONS: ReadonlyArray<{
  key: CoatLengthFilter;
  label: string;
}> = [
  { key: 'short', label: 'Short' },
  { key: 'medium', label: 'Medium' },
  { key: 'long', label: 'Long' },
  { key: 'wire', label: 'Wire' },
];

export const FILTERABLE_TRAIT_OPTIONS: ReadonlyArray<{
  key: FilterableTraitKey;
  label: string;
}> = [
  { key: 'good_with_children', label: 'Good with Children' },
  { key: 'good_with_dogs', label: 'Good with Dogs' },
  { key: 'good_with_strangers', label: 'Good with Strangers' },
  { key: 'apartment_friendly', label: 'Apartment Friendly' },
  { key: 'trainability', label: 'Trainability' },
  { key: 'energy', label: 'Energy Level' },
];

export const ROW_ITEM_HEIGHT = 96;
export const HEADER_ITEM_HEIGHT = 44;
export const MAX_RETRIES = 3;
export const BASE_RETRY_DELAY_MS = 500;
export const MAX_CONCURRENT_PAGE_FETCHES = 2;
export const SEARCH_DEBOUNCE_MS = 220;
