import {
  createEntityAdapter,
  createSelector,
  createSlice,
  PayloadAction,
} from '@reduxjs/toolkit';
import {
  BreedDetail,
  BreedGroup,
  BreedSummary,
  SyncMetadata,
} from '../types/breed';
import { toBreedSummary } from '../utils/breedTransformers';

export const breedSummariesAdapter = createEntityAdapter<BreedSummary>({
  sortComparer: (a, b) => a.name.localeCompare(b.name),
});

export interface BreedsState {
  hydrated: boolean;
  isOnline: boolean;
  summaries: ReturnType<typeof breedSummariesAdapter.getInitialState>;
  detailsById: Record<string, BreedDetail>;
  groups: BreedGroup[];
  groupsById: Record<string, BreedGroup>;
  syncMeta: SyncMetadata;
}

const initialSyncMeta: SyncMetadata = {
  lastSyncedAt: null,
  status: 'idle',
  errorMessage: null,
  pagesFetched: 0,
  totalPages: 0,
  totalRecords: 0,
  recordCount: 0,
  hasMore: false,
  isLoadingMore: false,
};

const initialState: BreedsState = {
  hydrated: false,
  isOnline: true,
  summaries: breedSummariesAdapter.getInitialState(),
  detailsById: {},
  groups: [],
  groupsById: {},
  syncMeta: initialSyncMeta,
};

const breedsSlice = createSlice({
  name: 'breeds',
  initialState,
  reducers: {
    hydrateFromCache(
      state,
      action: PayloadAction<{
        groups: BreedGroup[];
        summaries: BreedSummary[];
        syncMeta: SyncMetadata | null;
      }>,
    ) {
      const { groups, summaries, syncMeta } = action.payload;
      state.groups = groups;
      state.groupsById = {};
      for (const group of groups) {
        state.groupsById[group.id] = group;
      }
      breedSummariesAdapter.setAll(state.summaries, summaries);
      if (syncMeta) {
        state.syncMeta = {
          ...syncMeta,
          isLoadingMore: false,
        };
      }
      state.hydrated = true;
    },
    markHydrated(state) {
      state.hydrated = true;
    },
    setOnlineStatus(state, action: PayloadAction<boolean>) {
      state.isOnline = action.payload;
    },
    setSyncStarted(state) {
      state.syncMeta.status = 'syncing';
      state.syncMeta.errorMessage = null;
      state.syncMeta.isLoadingMore = false;
    },
    setLoadingMoreStarted(state) {
      state.syncMeta.isLoadingMore = true;
      state.syncMeta.errorMessage = null;
    },
    applyPageResult(
      state,
      action: PayloadAction<{
        groups: BreedGroup[];
        breeds: BreedDetail[];
        pageNumber: number;
        totalPages: number;
        totalRecords: number;
        lastSyncedAt: number;
        replaceAll?: boolean;
      }>,
    ) {
      const {
        groups,
        breeds,
        pageNumber,
        totalPages,
        totalRecords,
        lastSyncedAt,
        replaceAll = false,
      } = action.payload;

      if (groups.length > 0) {
        state.groups = groups;
        state.groupsById = {};
        for (const group of groups) {
          state.groupsById[group.id] = group;
        }
      }

      const summaries = breeds.map(toBreedSummary);
      if (replaceAll) {
        breedSummariesAdapter.setAll(state.summaries, summaries);
        state.detailsById = {};
      } else {
        breedSummariesAdapter.upsertMany(state.summaries, summaries);
      }

      for (const detail of breeds) {
        state.detailsById[detail.id] = detail;
      }

      state.syncMeta = {
        lastSyncedAt,
        status: 'idle',
        errorMessage: null,
        pagesFetched: pageNumber,
        totalPages,
        totalRecords,
        recordCount: state.summaries.ids.length,
        hasMore: pageNumber < totalPages,
        isLoadingMore: false,
      };
    },
    upsertSyncedWindow(
      state,
      action: PayloadAction<{
        groups: BreedGroup[];
        breeds: BreedDetail[];
        pagesFetched: number;
        totalPages: number;
      }>,
    ) {
      const { groups, breeds, pagesFetched, totalPages } = action.payload;
      if (groups.length > 0) {
        state.groups = groups;
        state.groupsById = {};
        for (const group of groups) {
          state.groupsById[group.id] = group;
        }
      }
      breedSummariesAdapter.upsertMany(
        state.summaries,
        breeds.map(toBreedSummary),
      );
      for (const detail of breeds) {
        state.detailsById[detail.id] = detail;
      }
      state.syncMeta.status = 'syncing';
      state.syncMeta.pagesFetched = pagesFetched;
      state.syncMeta.totalPages = totalPages;
      state.syncMeta.recordCount = state.summaries.ids.length;
      state.syncMeta.hasMore = pagesFetched < totalPages;
    },
    applySyncedDataset(
      state,
      action: PayloadAction<{
        groups: BreedGroup[];
        breeds: BreedDetail[];
        syncMeta: SyncMetadata;
      }>,
    ) {
      const { groups, breeds, syncMeta } = action.payload;
      if (groups.length > 0) {
        state.groups = groups;
        state.groupsById = {};
        for (const group of groups) {
          state.groupsById[group.id] = group;
        }
      }

      const incomingSummaries = breeds.map(toBreedSummary);
      if (syncMeta.status === 'idle') {
        breedSummariesAdapter.setAll(state.summaries, incomingSummaries);
      } else {
        breedSummariesAdapter.upsertMany(state.summaries, incomingSummaries);
      }

      for (const detail of breeds) {
        state.detailsById[detail.id] = detail;
      }

      state.syncMeta = {
        ...syncMeta,
        recordCount: state.summaries.ids.length,
      };
    },
    setSyncFailed(
      state,
      action: PayloadAction<{ errorMessage: string; partial?: boolean }>,
    ) {
      state.syncMeta.status = action.payload.partial ? 'partial' : 'error';
      state.syncMeta.errorMessage = action.payload.errorMessage;
      state.syncMeta.isLoadingMore = false;
    },
    setLoadingMoreFailed(state, action: PayloadAction<string>) {
      state.syncMeta.isLoadingMore = false;
      state.syncMeta.status = 'partial';
      state.syncMeta.errorMessage = action.payload;
    },
    upsertBreedDetail(state, action: PayloadAction<BreedDetail>) {
      const detail = action.payload;
      state.detailsById[detail.id] = detail;
      breedSummariesAdapter.upsertOne(state.summaries, toBreedSummary(detail));
    },
  },
});

export const {
  hydrateFromCache,
  markHydrated,
  setOnlineStatus,
  setSyncStarted,
  setLoadingMoreStarted,
  applyPageResult,
  upsertSyncedWindow,
  applySyncedDataset,
  setSyncFailed,
  setLoadingMoreFailed,
  upsertBreedDetail,
} = breedsSlice.actions;

export const breedsReducer = breedsSlice.reducer;

export const selectBreedsSlice = (state: { breeds: BreedsState }): BreedsState =>
  state.breeds;

export const summarySelectors = breedSummariesAdapter.getSelectors(
  (state: { breeds: BreedsState }) => state.breeds.summaries,
);

export const selectAllBreedSummaries = summarySelectors.selectAll;
export const selectBreedSummaryById = summarySelectors.selectById;

export const selectBreedDetailById = createSelector(
  [selectBreedsSlice, (_state: { breeds: BreedsState }, id: string) => id],
  (breeds, id) => breeds.detailsById[id] ?? null,
);
