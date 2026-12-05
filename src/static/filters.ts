import {
  COAT_LENGTH_OPTIONS,
  FILTERABLE_TRAIT_OPTIONS,
  SIZE_BAND_OPTIONS,
} from '../config/constants';

export const STATIC_FILTER_CONFIG = {
  sizeBands: SIZE_BAND_OPTIONS,
  coatLengths: COAT_LENGTH_OPTIONS,
  traitThresholds: FILTERABLE_TRAIT_OPTIONS,
  hypoallergenicOptions: [
    { key: null, label: 'Any' },
    { key: true, label: 'Hypoallergenic Only' },
    { key: false, label: 'Non-Hypoallergenic' },
  ] as const,
} as const;
