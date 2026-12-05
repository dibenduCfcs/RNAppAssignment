import {
  applyPageResult,
  applySyncedDataset,
  breedsReducer,
  hydrateFromCache,
  selectAllBreedSummaries,
  selectBreedDetailById,
} from '../redux/breedsSlice';
import { BreedDetail } from '../types/breed';

const makeDetail = (id: string, name: string): BreedDetail => ({
  id,
  name,
  otherNames: [],
  groupId: 'grp-1',
  groupName: 'Working Group',
  sizeBand: 'large',
  coatLength: 'short',
  coatType: 'smooth',
  hypoallergenic: false,
  primaryThumbUrl: null,
  primaryImageId: null,
  temperamentPreview: ['loyal'],
  traits: {
    energy: 4,
    barking: 2,
    drooling: 2,
    grooming: 2,
    shedding: 3,
    trainability: 4,
    good_with_dogs: 3,
    exercise_minutes: 60,
    apartment_friendly: 2,
    good_with_children: 4,
    good_with_strangers: 3,
    temperament: ['loyal'],
  },
  updatedAt: 100,
  description: 'A sturdy working dog.',
  life: { min: 10, max: 12 },
  maleWeight: { min: 35, max: 45 },
  femaleWeight: { min: 30, max: 38 },
  maleHeight: { min: 60, max: 66 },
  femaleHeight: { min: 56, max: 62 },
  origin: { era: '19th century', region: 'Bavaria', country: 'Germany' },
  coat: { type: 'smooth', length: 'short', colors: ['black', 'tan'] },
  recognizedBy: ['AKC'],
  sources: [],
  images: [],
});

describe('breedsSlice', () => {
  it('hydrates cached summaries and preserves missing pages during partial sync', () => {
    let state = breedsReducer(undefined, { type: '@@INIT' });

    const cachedDetail = makeDetail('b-old', 'Boxer');
    state = breedsReducer(
      state,
      hydrateFromCache({
        groups: [{ id: 'grp-1', name: 'Working Group', breedCount: 2 }],
        summaries: [cachedDetail],
        syncMeta: {
          lastSyncedAt: 50,
          status: 'idle',
          errorMessage: null,
          pagesFetched: 6,
          totalPages: 6,
          totalRecords: 1,
          recordCount: 1,
          hasMore: false,
          isLoadingMore: false,
        },
      }),
    );

    expect(state.hydrated).toBe(true);
    expect(selectAllBreedSummaries({ breeds: state })).toHaveLength(1);

    // Partial sync brings in a new breed while page containing Boxer failed
    const newDetail = makeDetail('b-new', 'Akita');
    state = breedsReducer(
      state,
      applySyncedDataset({
        groups: [{ id: 'grp-1', name: 'Working Group', breedCount: 2 }],
        breeds: [newDetail],
        syncMeta: {
          lastSyncedAt: 50,
          status: 'partial',
          errorMessage: 'Failed page 2',
          pagesFetched: 5,
          totalPages: 6,
          totalRecords: 2,
          recordCount: 1,
          hasMore: true,
          isLoadingMore: false,
        },
      }),
    );

    const summaries = selectAllBreedSummaries({ breeds: state });
    expect(summaries.map(s => s.name)).toEqual(['Akita', 'Boxer']);
    expect(selectBreedDetailById({ breeds: state }, 'b-new')?.name).toBe('Akita');
  });

  it('appends paginated pages sequentially via applyPageResult until hasMore is false', () => {
    let state = breedsReducer(undefined, { type: '@@INIT' });

    state = breedsReducer(
      state,
      applyPageResult({
        groups: [{ id: 'grp-1', name: 'Working Group', breedCount: 2 }],
        breeds: [makeDetail('b-1', 'Akita')],
        pageNumber: 1,
        totalPages: 2,
        totalRecords: 2,
        lastSyncedAt: 100,
        replaceAll: true,
      }),
    );

    expect(state.syncMeta.pagesFetched).toBe(1);
    expect(state.syncMeta.hasMore).toBe(true);
    expect(selectAllBreedSummaries({ breeds: state })).toHaveLength(1);

    state = breedsReducer(
      state,
      applyPageResult({
        groups: [],
        breeds: [makeDetail('b-2', 'Boxer')],
        pageNumber: 2,
        totalPages: 2,
        totalRecords: 2,
        lastSyncedAt: 200,
        replaceAll: false,
      }),
    );

    expect(state.syncMeta.pagesFetched).toBe(2);
    expect(state.syncMeta.hasMore).toBe(false);
    expect(selectAllBreedSummaries({ breeds: state }).map(s => s.id)).toEqual([
      'b-1',
      'b-2',
    ]);
  });
});
