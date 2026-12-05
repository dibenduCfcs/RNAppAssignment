import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import { MAX_CONCURRENT_PAGE_FETCHES } from '../config/constants';
import { APP_CONFIG } from '../config/env';
import {
  applyPageResult,
  applySyncedDataset,
  BreedsState,
  setLoadingMoreFailed,
  setLoadingMoreStarted,
  setSyncFailed,
  setSyncStarted,
  upsertBreedDetail,
  upsertSyncedWindow,
} from '../redux/breedsSlice';
import {
  persistGroupsAndBreeds,
  persistSingleBreed,
  persistSyncMeta,
} from '../service/database';
import { BreedDetail, BreedGroup, SyncMetadata } from '../types/breed';
import { isRetryableHttpStatus, withRetry } from '../utils/backoff';
import {
  transformBreedDto,
  transformGroupDto,
} from '../utils/breedTransformers';
import {
  parseGroupsResponse,
  parsePaginatedBreedsResponse,
  parseSingleBreedResponse,
} from '../utils/typeGuards';

export class ApiFetchError extends Error {
  public readonly status: number | null;
  public readonly retryable: boolean;

  constructor(message: string, status: number | null, retryable: boolean) {
    super(message);
    this.name = 'ApiFetchError';
    this.status = status;
    this.retryable = retryable;
  }
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiFetchError) {
    return error.retryable;
  }
  return true;
}

export async function fetchJsonWithRetry(
  url: string,
  timeoutMs = APP_CONFIG.requestTimeoutMs,
): Promise<unknown> {
  return withRetry(
    async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new ApiFetchError(
            `HTTP ${response.status} fetching ${url}`,
            response.status,
            isRetryableHttpStatus(response.status),
          );
        }
        return (await response.json()) as unknown;
      } catch (err) {
        if (err instanceof ApiFetchError) {
          throw err;
        }
        const message =
          err instanceof Error ? err.message : 'Network request failed';
        throw new ApiFetchError(message, null, true);
      } finally {
        clearTimeout(timer);
      }
    },
    { shouldRetry: isRetryableError },
  );
}

export interface PageFetchResult {
  groups: BreedGroup[];
  breeds: BreedDetail[];
  currentPage: number;
  totalPages: number;
  totalRecords: number;
}

/**
 * Fetches a single page (default 48 records) from Dog API v2.
 * On page 1, also fetches /groups so group labels are ready immediately.
 */
export async function fetchBreedsPage(
  pageNumber: number,
  existingGroups: readonly BreedGroup[] = [],
  fetcher: (url: string) => Promise<unknown> = fetchJsonWithRetry,
  baseUrl = APP_CONFIG.apiBaseUrl,
  pageSize = APP_CONFIG.pageSize,
): Promise<PageFetchResult> {
  const pageUrl = `${baseUrl}/breeds?page[number]=${pageNumber}&page[size]=${pageSize}`;

  let groups: BreedGroup[] = [...existingGroups];
  let pageRaw: unknown;

  if (pageNumber === 1 || groups.length === 0) {
    const groupsUrl = `${baseUrl}/groups`;
    const [groupsResult, pageResult] = await Promise.allSettled([
      fetcher(groupsUrl),
      fetcher(pageUrl),
    ]);

    if (groupsResult.status === 'fulfilled') {
      const parsedGroups = parseGroupsResponse(groupsResult.value);
      if (parsedGroups) {
        groups = parsedGroups.data.map(transformGroupDto);
      }
    }

    if (pageResult.status === 'rejected') {
      const reason =
        pageResult.reason instanceof Error
          ? pageResult.reason.message
          : `Failed to fetch breeds page ${pageNumber}`;
      throw new Error(reason);
    }
    pageRaw = pageResult.value;
  } else {
    pageRaw = await fetcher(pageUrl);
  }

  const parsedPage = parsePaginatedBreedsResponse(pageRaw);
  if (!parsedPage) {
    throw new Error(`Malformed Dog API response on breeds page ${pageNumber}`);
  }

  const groupNameById = new Map<string, string>();
  for (const group of groups) {
    groupNameById.set(group.id, group.name);
  }

  const nowMs = Date.now();
  const breeds = parsedPage.data.map(dto =>
    transformBreedDto(dto, groupNameById, nowMs),
  );

  const totalPages = Math.max(pageNumber, parsedPage.meta.pagination.last);
  const totalRecords = Math.max(
    breeds.length,
    parsedPage.meta.pagination.records,
  );

  return {
    groups,
    breeds,
    currentPage: pageNumber,
    totalPages,
    totalRecords,
  };
}

export interface MergedSyncResult {
  groups: BreedGroup[];
  breeds: BreedDetail[];
  pagesFetched: number;
  totalPages: number;
  totalRecords: number;
  failedPages: number[];
  errorMessage: string | null;
}

export interface SyncWindowBatch {
  groups: BreedGroup[];
  breeds: BreedDetail[];
  pagesFetched: number;
  totalPages: number;
}

function yieldToUiLoop(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

/**
 * Fetches all 9 breed groups and merges all 6 paginated pages (48/page -> 283 breeds)
 * using windowed bounded concurrency, progressive batch streaming, and partial-failure resilience.
 */
export async function fetchAndMergeAllBreeds(
  fetcher: (url: string) => Promise<unknown> = fetchJsonWithRetry,
  baseUrl = APP_CONFIG.apiBaseUrl,
  pageSize = APP_CONFIG.pageSize,
  onWindowMerged?: (batch: SyncWindowBatch) => Promise<void> | void,
): Promise<MergedSyncResult> {
  const groupsUrl = `${baseUrl}/groups`;
  const page1Url = `${baseUrl}/breeds?page[number]=1&page[size]=${pageSize}`;

  const [groupsResult, page1Result] = await Promise.allSettled([
    fetcher(groupsUrl),
    fetcher(page1Url),
  ]);

  let groups: BreedGroup[] = [];
  if (groupsResult.status === 'fulfilled') {
    const parsedGroups = parseGroupsResponse(groupsResult.value);
    if (parsedGroups) {
      groups = parsedGroups.data.map(transformGroupDto);
    }
  }

  if (page1Result.status === 'rejected') {
    const reason =
      page1Result.reason instanceof Error
        ? page1Result.reason.message
        : 'Failed to fetch breeds page 1';
    throw new Error(reason);
  }

  const parsedPage1 = parsePaginatedBreedsResponse(page1Result.value);
  if (!parsedPage1) {
    throw new Error('Malformed Dog API response on breeds page 1');
  }

  const groupNameById = new Map<string, string>();
  for (const group of groups) {
    groupNameById.set(group.id, group.name);
  }

  const totalPages = Math.max(1, parsedPage1.meta.pagination.last);
  const totalRecords = parsedPage1.meta.pagination.records;
  const nowMs = Date.now();
  const mergedById = new Map<string, BreedDetail>();

  const page1Breeds = parsedPage1.data.map(dto =>
    transformBreedDto(dto, groupNameById, nowMs),
  );
  for (const breed of page1Breeds) {
    mergedById.set(breed.id, breed);
  }

  const remainingPages: number[] = [];
  for (let p = 2; p <= totalPages; p++) {
    remainingPages.push(p);
  }

  const failedPages: number[] = [];
  let pagesFetched = 1;

  if (onWindowMerged && page1Breeds.length > 0) {
    await onWindowMerged({
      groups,
      breeds: page1Breeds,
      pagesFetched,
      totalPages,
    });
  }

  for (
    let idx = 0;
    idx < remainingPages.length;
    idx += MAX_CONCURRENT_PAGE_FETCHES
  ) {
    const batch = remainingPages.slice(idx, idx + MAX_CONCURRENT_PAGE_FETCHES);
    const settled = await Promise.allSettled(
      batch.map(async pageNum => {
        const url = `${baseUrl}/breeds?page[number]=${pageNum}&page[size]=${pageSize}`;
        const raw = await fetcher(url);
        const parsed = parsePaginatedBreedsResponse(raw);
        if (!parsed) {
          throw new Error(`Malformed response on page ${pageNum}`);
        }
        return { pageNum, dtos: parsed.data };
      }),
    );

    const windowBreeds: BreedDetail[] = [];
    settled.forEach((res, offset) => {
      const pageNum = batch[offset];
      if (res.status === 'fulfilled') {
        pagesFetched += 1;
        for (const dto of res.value.dtos) {
          const transformed = transformBreedDto(dto, groupNameById, nowMs);
          mergedById.set(transformed.id, transformed);
          windowBreeds.push(transformed);
        }
      } else if (typeof pageNum === 'number') {
        failedPages.push(pageNum);
      }
    });

    if (onWindowMerged && windowBreeds.length > 0) {
      await onWindowMerged({
        groups,
        breeds: windowBreeds,
        pagesFetched,
        totalPages,
      });
    }

    if (idx + MAX_CONCURRENT_PAGE_FETCHES < remainingPages.length) {
      await yieldToUiLoop();
    }
  }

  const breeds = Array.from(mergedById.values());

  const errorMessage =
    failedPages.length > 0
      ? `Synced ${pagesFetched}/${totalPages} pages (failed pages: ${failedPages.join(', ')})`
      : groupsResult.status === 'rejected'
        ? 'Breed groups could not be refreshed; showing cached group labels.'
        : null;

  return {
    groups,
    breeds,
    pagesFetched,
    totalPages,
    totalRecords,
    failedPages,
    errorMessage,
  };
}

export interface DogApiError {
  message: string;
}

export const dogApi = createApi({
  reducerPath: 'dogApi',
  baseQuery: fakeBaseQuery<DogApiError>(),
  tagTypes: ['Breeds', 'BreedDetail'],
  endpoints: builder => ({
    fetchInitialBreedsPage: builder.mutation<SyncMetadata, void>({
      async queryFn(_arg, api) {
        api.dispatch(setSyncStarted());
        const state = api.getState() as { breeds: BreedsState };

        try {
          const page1 = await fetchBreedsPage(1, state.breeds.groups);
          const nowMs = Date.now();
          const nextSyncMeta: SyncMetadata = {
            lastSyncedAt: nowMs,
            status: 'idle',
            errorMessage: null,
            pagesFetched: 1,
            totalPages: page1.totalPages,
            totalRecords: page1.totalRecords,
            recordCount: page1.breeds.length,
            hasMore: page1.totalPages > 1,
            isLoadingMore: false,
          };

          await persistGroupsAndBreeds(
            page1.groups,
            page1.breeds,
            nextSyncMeta,
            true,
          );

          api.dispatch(
            applyPageResult({
              groups: page1.groups,
              breeds: page1.breeds,
              pageNumber: 1,
              totalPages: page1.totalPages,
              totalRecords: page1.totalRecords,
              lastSyncedAt: nowMs,
              replaceAll: true,
            }),
          );

          return { data: nextSyncMeta };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Unable to load dog breeds';
          api.dispatch(setSyncFailed({ errorMessage: message }));
          const failedMeta: SyncMetadata = {
            ...state.breeds.syncMeta,
            status: 'error',
            errorMessage: message,
            isLoadingMore: false,
          };
          await persistSyncMeta(failedMeta).catch(() => undefined);
          return { error: { message } };
        }
      },
      invalidatesTags: ['Breeds'],
    }),

    fetchNextBreedsPage: builder.mutation<SyncMetadata, number>({
      async queryFn(pageNumber, api) {
        const state = api.getState() as { breeds: BreedsState };
        if (state.breeds.syncMeta.isLoadingMore) {
          return { data: state.breeds.syncMeta };
        }
        api.dispatch(setLoadingMoreStarted());

        try {
          const pageData = await fetchBreedsPage(
            pageNumber,
            state.breeds.groups,
          );
          const nowMs = Date.now();
          const latestState = api.getState() as { breeds: BreedsState };
          const nextCount =
            latestState.breeds.summaries.ids.length + pageData.breeds.length;

          const nextSyncMeta: SyncMetadata = {
            lastSyncedAt: nowMs,
            status: 'idle',
            errorMessage: null,
            pagesFetched: pageNumber,
            totalPages: pageData.totalPages,
            totalRecords: pageData.totalRecords,
            recordCount: nextCount,
            hasMore: pageNumber < pageData.totalPages,
            isLoadingMore: false,
          };

          await persistGroupsAndBreeds(
            pageData.groups,
            pageData.breeds,
            nextSyncMeta,
            false,
          );

          api.dispatch(
            applyPageResult({
              groups: pageData.groups,
              breeds: pageData.breeds,
              pageNumber,
              totalPages: pageData.totalPages,
              totalRecords: pageData.totalRecords,
              lastSyncedAt: nowMs,
              replaceAll: false,
            }),
          );

          return { data: nextSyncMeta };
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : `Failed to load page ${pageNumber}`;
          api.dispatch(setLoadingMoreFailed(message));
          return { error: { message } };
        }
      },
    }),

    syncAllBreeds: builder.mutation<SyncMetadata, void>({
      async queryFn(_arg, api) {
        api.dispatch(setSyncStarted());
        const state = api.getState() as { breeds: BreedsState };

        try {
          const merged = await fetchAndMergeAllBreeds(
            fetchJsonWithRetry,
            APP_CONFIG.apiBaseUrl,
            APP_CONFIG.pageSize,
            async batch => {
              const latestState = api.getState() as { breeds: BreedsState };
              const resolvedGroups =
                batch.groups.length > 0
                  ? batch.groups
                  : latestState.breeds.groups;

              const windowSyncMeta: SyncMetadata = {
                lastSyncedAt: latestState.breeds.syncMeta.lastSyncedAt,
                status: 'syncing',
                errorMessage: null,
                pagesFetched: batch.pagesFetched,
                totalPages: batch.totalPages,
                totalRecords: latestState.breeds.syncMeta.totalRecords,
                recordCount: latestState.breeds.summaries.ids.length,
                hasMore: batch.pagesFetched < batch.totalPages,
                isLoadingMore: false,
              };

              await persistGroupsAndBreeds(
                resolvedGroups,
                batch.breeds,
                windowSyncMeta,
              );

              api.dispatch(
                upsertSyncedWindow({
                  groups: resolvedGroups,
                  breeds: batch.breeds,
                  pagesFetched: batch.pagesFetched,
                  totalPages: batch.totalPages,
                }),
              );
            },
          );
          const isPartial =
            merged.failedPages.length > 0 || merged.errorMessage !== null;

          const nextSyncMeta: SyncMetadata = {
            lastSyncedAt:
              merged.failedPages.length === 0
                ? Date.now()
                : state.breeds.syncMeta.lastSyncedAt ?? Date.now(),
            status: isPartial ? 'partial' : 'idle',
            errorMessage: merged.errorMessage,
            pagesFetched: merged.pagesFetched,
            totalPages: merged.totalPages,
            totalRecords: merged.totalRecords,
            recordCount: merged.breeds.length,
            hasMore: false,
            isLoadingMore: false,
          };

          const resolvedGroups =
            merged.groups.length > 0 ? merged.groups : state.breeds.groups;

          await persistSyncMeta(nextSyncMeta);

          api.dispatch(
            applySyncedDataset({
              groups: resolvedGroups,
              breeds: merged.breeds,
              syncMeta: nextSyncMeta,
            }),
          );

          return { data: nextSyncMeta };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Unable to sync dog breeds';
          api.dispatch(setSyncFailed({ errorMessage: message }));
          const failedMeta: SyncMetadata = {
            ...state.breeds.syncMeta,
            status: 'error',
            errorMessage: message,
            isLoadingMore: false,
          };
          await persistSyncMeta(failedMeta).catch(() => undefined);
          return { error: { message } };
        }
      },
      invalidatesTags: ['Breeds'],
    }),

    refreshBreedById: builder.query<BreedDetail, string>({
      async queryFn(breedId, api) {
        try {
          const url = `${APP_CONFIG.apiBaseUrl}/breeds/${encodeURIComponent(breedId)}`;
          const raw = await fetchJsonWithRetry(url);
          const parsed = parseSingleBreedResponse(raw);
          if (!parsed) {
            return { error: { message: 'Malformed single breed payload' } };
          }

          const state = api.getState() as { breeds: BreedsState };
          const groupNameById = new Map<string, string>();
          for (const group of state.breeds.groups) {
            groupNameById.set(group.id, group.name);
          }

          const detail = transformBreedDto(parsed.data, groupNameById);
          await persistSingleBreed(detail);
          api.dispatch(upsertBreedDetail(detail));
          return { data: detail };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Failed to refresh breed';
          return { error: { message } };
        }
      },
      providesTags: (_result, _error, breedId) => [
        { type: 'BreedDetail', id: breedId },
      ],
    }),
  }),
});

export const {
  useFetchInitialBreedsPageMutation,
  useFetchNextBreedsPageMutation,
  useSyncAllBreedsMutation,
  useLazyRefreshBreedByIdQuery,
} = dogApi;
