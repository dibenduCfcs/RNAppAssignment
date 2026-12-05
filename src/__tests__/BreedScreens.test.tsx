import React from 'react';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import { TraitScaleBar } from '../components/TraitScaleBar';
import { SyncStatusBanner } from '../components/SyncStatusBanner';
import { TRAIT_DESCRIPTORS } from '../config/constants';
import { DARK_THEME, LIGHT_THEME } from '../config/theme';
import {
  hydrateFromCache,
  setOnlineStatus,
  upsertBreedDetail,
} from '../redux/breedsSlice';
import { setSelectedGroups } from '../redux/filtersSlice';
import { store } from '../redux/store';
import { BreedDetailScreen } from '../screens/BreedDetailScreen';
import { BreedFiltersScreen } from '../screens/BreedFiltersScreen';
import { BreedListScreen } from '../screens/BreedListScreen';
import { BreedDetail } from '../types/breed';

const MOCK_DETAIL: BreedDetail = {
  id: 'breed-golden',
  name: 'Golden Retriever',
  otherNames: ['Yellow Retriever'],
  groupId: 'grp-sporting',
  groupName: 'Sporting Group',
  sizeBand: 'large',
  coatLength: 'medium',
  coatType: 'double',
  hypoallergenic: false,
  primaryThumbUrl: 'https://images.dogapi.dog/thumb.jpg',
  primaryImageId: 'img-1',
  temperamentPreview: ['friendly', 'intelligent', 'devoted'],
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
    temperament: ['friendly', 'intelligent', 'devoted'],
  },
  updatedAt: 1700000000000,
  description: 'A gentle and intelligent sporting dog.',
  life: { min: 10, max: 12 },
  maleWeight: { min: 29, max: 34 },
  femaleWeight: { min: 25, max: 32 },
  maleHeight: { min: 58, max: 61 },
  femaleHeight: { min: 55, max: 57 },
  origin: { era: 'mid-19th century', region: 'Scotland', country: 'United Kingdom' },
  coat: { type: 'double', length: 'medium', colors: ['Golden', 'Light Golden'] },
  recognizedBy: ['AKC', 'KC', 'FCI'],
  sources: [{ url: 'https://example.com/golden', title: 'AKC Standard' }],
  images: [
    {
      id: 'img-1',
      url: 'https://images.dogapi.dog/full.jpg',
      thumb: 'https://images.dogapi.dog/thumb.jpg',
      medium: 'https://images.dogapi.dog/med.jpg',
      large: 'https://images.dogapi.dog/large.jpg',
      attribution: {
        author: 'Jane Doe',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0',
        source: 'wikimedia_commons',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Golden.jpg',
      },
    },
  ],
};

describe('UI Components & BreedDetailScreen', () => {
  it('renders SyncStatusBanner offline and partial states', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SyncStatusBanner
          syncMeta={{
            lastSyncedAt: Date.now() - 2 * 3600 * 1000,
            status: 'partial',
            errorMessage: 'Failed page 5',
            pagesFetched: 5,
            totalPages: 6,
            totalRecords: 283,
            recordCount: 240,
            hasMore: true,
            isLoadingMore: false,
          }}
          isOnline={false}
          totalVisibleCount={240}
          totalCachedCount={240}
          theme={DARK_THEME}
          onRetry={jest.fn()}
        />,
      );
    });
    try {
      const text = JSON.stringify(tree?.toJSON());
      expect(text).toContain('Offline mode');
      expect(text).toContain('Failed page 5');
      expect(text).toContain('240 / 283 breeds (P5/6)');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  it('renders clearly visible syncing loader and progress bar when syncing', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SyncStatusBanner
          syncMeta={{
            lastSyncedAt: Date.now(),
            status: 'syncing',
            errorMessage: null,
            pagesFetched: 3,
            totalPages: 6,
            totalRecords: 283,
            recordCount: 144,
            hasMore: true,
            isLoadingMore: false,
          }}
          isOnline={true}
          totalVisibleCount={144}
          totalCachedCount={144}
          theme={LIGHT_THEME}
          onRetry={jest.fn()}
        />,
      );
    });
    const text = JSON.stringify(tree?.toJSON());
    expect(text).toContain('Loading page 3/6...');
    const progressBar = tree?.root.findAll(
      node => node.props.accessibilityRole === 'progressbar',
    )[0];
    expect(progressBar?.props.accessibilityValue.now).toBe(50);
    await ReactTestRenderer.act(async () => {
      tree?.unmount();
    });
  });

  it('renders TraitScaleBar for both 1-5 scale and exercise_minutes', async () => {
    const exerciseDesc = TRAIT_DESCRIPTORS.find(
      d => d.key === 'exercise_minutes',
    );
    expect(exerciseDesc).toBeDefined();

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      if (exerciseDesc) {
        tree = ReactTestRenderer.create(
          <TraitScaleBar
            descriptor={exerciseDesc}
            value={60}
            theme={LIGHT_THEME}
          />,
        );
      }
    });
    const text = JSON.stringify(tree?.toJSON());
    expect(text).toContain('60 min/day');
  });

  it('renders BreedDetailScreen overview, traits, and gallery with attribution', async () => {
    store.dispatch(
      hydrateFromCache({
        groups: [{ id: 'grp-sporting', name: 'Sporting Group', breedCount: 1 }],
        summaries: [MOCK_DETAIL],
        syncMeta: null,
      }),
    );
    store.dispatch(setOnlineStatus(false));
    store.dispatch(upsertBreedDetail(MOCK_DETAIL));

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <BreedDetailScreen
            route={{
              key: 'detail-1',
              name: 'BreedDetail',
              params: { breedId: 'breed-golden', breedName: 'Golden Retriever' },
            }}
            navigation={{} as never}
          />
        </Provider>,
      );
    });

    const overviewText = JSON.stringify(tree?.toJSON());
    expect(overviewText).toContain('Golden Retriever');
    expect(overviewText).toContain('Scotland');
    expect(overviewText).toContain('AKC, KC, FCI');

    // Switch to Gallery tab and confirm attribution is surfaced
    const tabNodes = tree?.root.findAll(
      node =>
        node.props.accessibilityRole === 'tab' &&
        typeof node.props.onPress === 'function',
    );
    const galleryTab = tabNodes?.[2];
    expect(galleryTab).toBeDefined();

    await ReactTestRenderer.act(async () => {
      galleryTab?.props.onPress();
    });

    const galleryText = JSON.stringify(tree?.toJSON());
    expect(galleryText).toContain('Jane Doe');
    expect(galleryText).toContain('CC BY 4.0');
    expect(galleryText).toContain('wikimedia_commons');
    await ReactTestRenderer.act(async () => {
      tree?.unmount();
    });
  });

  it('renders BreedFiltersScreen with multi-select bottom-sheet dropdowns and applies filters', async () => {
    const mockGoBack = jest.fn();
    const mockSetOptions = jest.fn();

    store.dispatch(
      hydrateFromCache({
        groups: [{ id: 'grp-sporting', name: 'Sporting Group', breedCount: 32 }],
        summaries: [MOCK_DETAIL],
        syncMeta: null,
      }),
    );

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <BreedFiltersScreen
            route={{
              key: 'filters-1',
              name: 'BreedFilters',
              params: undefined,
            }}
            navigation={
              {
                goBack: mockGoBack,
                setOptions: mockSetOptions,
              } as never
            }
          />
        </Provider>,
      );
    });

    const text = JSON.stringify(tree?.toJSON());
    expect(text).toContain('Breed Group');
    expect(text).toContain('Size Band');
    expect(text).toContain('Coat Length / Type');
    expect(text).toContain('Sporting Group');
    expect(text).toContain('Show All 1 Breeds');

    const applyBtn = tree?.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.accessibilityLabel === 'string' &&
        node.props.accessibilityLabel.includes('matching breeds'),
    )[0];
    expect(applyBtn).toBeDefined();

    await ReactTestRenderer.act(async () => {
      applyBtn?.props.onPress();
    });
    expect(mockGoBack).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      tree?.unmount();
    });
  });

  it('renders BreedListScreen horizontal category switcher and switches category on tap', async () => {
    const toyBreed: BreedDetail = {
      ...MOCK_DETAIL,
      id: 'breed-affen',
      name: 'Affenpinscher',
      groupId: 'grp-toy',
      groupName: 'Toy Group',
    };

    store.dispatch(
      hydrateFromCache({
        groups: [
          { id: 'grp-sporting', name: 'Sporting Group', breedCount: 1 },
          { id: 'grp-toy', name: 'Toy Group', breedCount: 1 },
        ],
        summaries: [MOCK_DETAIL, toyBreed],
        syncMeta: {
          lastSyncedAt: Date.now(),
          status: 'idle',
          errorMessage: null,
          pagesFetched: 6,
          totalPages: 6,
          totalRecords: 2,
          recordCount: 2,
          hasMore: false,
          isLoadingMore: false,
        },
      }),
    );

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={store}>
          <BreedListScreen
            route={{ key: 'list-1', name: 'BreedList', params: undefined }}
            navigation={{ navigate: jest.fn() } as never}
          />
        </Provider>,
      );
    });

    const extractText = (root: ReactTestRenderer.ReactTestRenderer | undefined) =>
      (root?.root.findAllByType('Text' as never) ?? [])
        .map(node =>
          node.children
            .filter((c): c is string => typeof c === 'string')
            .join(''),
        )
        .join(' | ');

    try {
      const initialText = extractText(tree);
      expect(initialText).toContain('All (');
      expect(initialText).toContain('Sporting (');
      expect(initialText).toContain('Toy (');
      expect(initialText).toContain('Golden Retriever');
      expect(initialText).toContain('Affenpinscher');

      const categoryTabs = tree?.root.findAll(
        node =>
          node.props.accessibilityRole === 'tab' &&
          typeof node.props.onPress === 'function',
      );
      expect(categoryTabs?.length).toBeGreaterThanOrEqual(3);

      await ReactTestRenderer.act(async () => {
        categoryTabs?.[2]?.props.onPress();
      });

      const filteredText = extractText(tree);
      expect(filteredText).toContain('All (2)');
      expect(filteredText).toContain('1 breeds');
      expect(filteredText).toContain('Affenpinscher');
      expect(filteredText).not.toContain('Golden Retriever');

      // Selecting 2+ categories groups all selected category badges together right after All
      await ReactTestRenderer.act(async () => {
        store.dispatch(
          hydrateFromCache({
            groups: [
              { id: 'grp-alpha', name: 'Affen Group', breedCount: 1 },
              { id: 'grp-herding', name: 'Herding Group', breedCount: 1 },
              { id: 'grp-working', name: 'Working Group', breedCount: 1 },
            ],
            summaries: [
              { ...MOCK_DETAIL, id: 'b-a', groupId: 'grp-alpha', groupName: 'Affen Group' },
              { ...MOCK_DETAIL, id: 'b-h', groupId: 'grp-herding', groupName: 'Herding Group' },
              { ...MOCK_DETAIL, id: 'b-w', groupId: 'grp-working', groupName: 'Working Group' },
            ],
            syncMeta: {
              lastSyncedAt: Date.now(),
              status: 'idle',
              errorMessage: null,
              pagesFetched: 6,
              totalPages: 6,
              totalRecords: 3,
              recordCount: 3,
              hasMore: false,
              isLoadingMore: false,
            },
          }),
        );
        store.dispatch(setSelectedGroups(['grp-alpha', 'grp-working']));
      });

      const groupedTabs = tree?.root.findAll(
        node =>
          node.props.accessibilityRole === 'tab' &&
          typeof node.props.onPress === 'function',
      );
      const tabLabels = (groupedTabs ?? []).map(tab =>
        tab
          .findAllByType('Text' as never)
          .map(t => t.children.filter((c): c is string => typeof c === 'string').join(''))
          .join(''),
      );
      expect(tabLabels).toEqual([
        'All (3)',
        'Affen (1)',
        'Working (1)',
        'Herding (1)',
      ]);
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });
});
