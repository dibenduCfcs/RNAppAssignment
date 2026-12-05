import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  BreedFilters,
  CoatLengthFilter,
  FilterableTraitKey,
  SizeBand,
} from '../types/breed';

const initialState: BreedFilters = {
  searchQuery: '',
  groupIds: [],
  sizeBands: [],
  coatLengths: [],
  hypoallergenic: null,
  traitThresholds: {},
};

function toggleArrayItem<T>(items: T[], value: T): T[] {
  return items.includes(value)
    ? items.filter(item => item !== value)
    : [...items, value];
}

const filtersSlice = createSlice({
  name: 'filters',
  initialState,
  reducers: {
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    toggleGroupFilter(state, action: PayloadAction<string>) {
      state.groupIds = toggleArrayItem(state.groupIds, action.payload);
    },
    setSelectedGroups(state, action: PayloadAction<string[]>) {
      state.groupIds = action.payload;
    },
    toggleSizeBandFilter(state, action: PayloadAction<SizeBand>) {
      state.sizeBands = toggleArrayItem(state.sizeBands, action.payload);
    },
    toggleCoatLengthFilter(state, action: PayloadAction<CoatLengthFilter>) {
      state.coatLengths = toggleArrayItem(state.coatLengths, action.payload);
    },
    setHypoallergenicFilter(state, action: PayloadAction<boolean | null>) {
      state.hypoallergenic = action.payload;
    },
    setTraitThreshold(
      state,
      action: PayloadAction<{ key: FilterableTraitKey; minScore: number | null }>,
    ) {
      const { key, minScore } = action.payload;
      if (minScore === null || minScore <= 1) {
        delete state.traitThresholds[key];
      } else {
        state.traitThresholds[key] = minScore;
      }
    },
    replaceFilters(_state, action: PayloadAction<BreedFilters>) {
      return action.payload;
    },
    resetFilters() {
      return initialState;
    },
  },
});

export const {
  setSearchQuery,
  toggleGroupFilter,
  setSelectedGroups,
  toggleSizeBandFilter,
  toggleCoatLengthFilter,
  setHypoallergenicFilter,
  setTraitThreshold,
  replaceFilters,
  resetFilters,
} = filtersSlice.actions;

export const filtersReducer = filtersSlice.reducer;
