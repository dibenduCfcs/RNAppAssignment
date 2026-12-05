export type SizeBand = 'small' | 'medium' | 'large' | 'giant';

export type CoatLengthFilter = 'short' | 'medium' | 'long' | 'wire';

export type ImageVariant = 'thumb' | 'medium' | 'large';

export type NumericTraitKey =
  | 'energy'
  | 'barking'
  | 'drooling'
  | 'grooming'
  | 'shedding'
  | 'trainability'
  | 'good_with_dogs'
  | 'exercise_minutes'
  | 'apartment_friendly'
  | 'good_with_children'
  | 'good_with_strangers';

export type FilterableTraitKey =
  | 'good_with_children'
  | 'good_with_dogs'
  | 'good_with_strangers'
  | 'apartment_friendly'
  | 'trainability'
  | 'energy';

export interface NumericRange {
  min: number;
  max: number;
}

export interface BreedOrigin {
  era: string | null;
  region: string | null;
  country: string | null;
}

export interface BreedCoat {
  type: string | null;
  length: string | null;
  colors: string[];
}

export interface BreedTraits {
  energy: number;
  barking: number;
  drooling: number;
  grooming: number;
  shedding: number;
  trainability: number;
  good_with_dogs: number;
  exercise_minutes: number;
  apartment_friendly: number;
  good_with_children: number;
  good_with_strangers: number;
  temperament: string[];
}

export interface BreedImageAttribution {
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  source: string | null;
  sourceUrl: string | null;
}

export interface BreedImage {
  id: string;
  url: string;
  thumb: string;
  medium: string;
  large: string;
  attribution: BreedImageAttribution;
}

export interface BreedSource {
  url: string;
  title: string;
}

export interface BreedGroup {
  id: string;
  name: string;
  breedCount: number;
}

/**
 * Lightweight projection passed to virtualized list rows so 283 rows scroll at 60fps
 * without retaining descriptions, sources, or 9-10 gallery image payloads per row.
 */
export interface BreedSummary {
  id: string;
  name: string;
  otherNames: string[];
  groupId: string;
  groupName: string;
  sizeBand: SizeBand;
  coatLength: string | null;
  coatType: string | null;
  hypoallergenic: boolean;
  primaryThumbUrl: string | null;
  primaryImageId: string | null;
  temperamentPreview: string[];
  traits: BreedTraits;
  updatedAt: number;
}

/**
 * Full breed entity hydrated from SQLite / refreshed via GET /api/v2/breeds/:id.
 */
export interface BreedDetail extends BreedSummary {
  description: string;
  life: NumericRange | null;
  maleWeight: NumericRange | null;
  femaleWeight: NumericRange | null;
  maleHeight: NumericRange | null;
  femaleHeight: NumericRange | null;
  origin: BreedOrigin | null;
  coat: BreedCoat | null;
  recognizedBy: string[];
  sources: BreedSource[];
  images: BreedImage[];
}

export interface BreedFilters {
  searchQuery: string;
  groupIds: string[];
  sizeBands: SizeBand[];
  coatLengths: CoatLengthFilter[];
  hypoallergenic: boolean | null;
  traitThresholds: Partial<Record<FilterableTraitKey, number>>;
}

export type SyncStatus = 'idle' | 'syncing' | 'error' | 'partial';

export interface SyncMetadata {
  lastSyncedAt: number | null;
  status: SyncStatus;
  errorMessage: string | null;
  pagesFetched: number;
  totalPages: number;
  totalRecords: number;
  recordCount: number;
  hasMore: boolean;
  isLoadingMore: boolean;
}

export type BreedListItem =
  | {
      type: 'header';
      id: string;
      groupId: string;
      groupName: string;
      count: number;
    }
  | {
      type: 'breed';
      id: string;
      breedId: string;
    };
