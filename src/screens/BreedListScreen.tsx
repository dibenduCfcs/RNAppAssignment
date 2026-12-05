import { FlashList, ListRenderItem } from '@shopify/flash-list';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Layers, Search, SlidersHorizontal, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useSyncAllBreedsMutation } from '../api/dogApi';
import { BreedRow } from '../components/BreedRow';
import { GroupHeader } from '../components/GroupHeader';
import { SyncStatusBanner } from '../components/SyncStatusBanner';
import {
  FILTERABLE_TRAIT_OPTIONS,
  SEARCH_DEBOUNCE_MS,
} from '../config/constants';
import { APP_CONFIG } from '../config/env';
import { getTheme } from '../config/theme';
import { selectAllBreedSummaries } from '../redux/breedsSlice';
import {
  resetFilters,
  setHypoallergenicFilter,
  setSearchQuery,
  setSelectedGroups,
  setTraitThreshold,
  toggleCoatLengthFilter,
  toggleGroupFilter,
  toggleSizeBandFilter,
} from '../redux/filtersSlice';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { STRINGS } from '../static/strings';
import { BreedListItem, FilterableTraitKey } from '../types/breed';
import { RootStackParamList } from '../types/navigation';
import {
  buildGroupedListItems,
  countActiveFilters,
  filterBreedSummaries,
} from '../utils/breedFiltering';

type Props = NativeStackScreenProps<RootStackParamList, 'BreedList'>;

const FLASHLIST_OVERRIDE_PROPS = {
  initialDrawBatchSize: 12,
  removeClippedSubviews: false,
};

const PAGE_SIZE = APP_CONFIG.pageSize;

function formatShortGroupName(name: string): string {
  return name.replace(/\s+Group$/i, '').replace(/\s+Class$/i, '');
}

export const BreedListScreen: React.FC<Props> = ({ navigation }) => {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);

  const dispatch = useAppDispatch();
  const allBreeds = useAppSelector(selectAllBreedSummaries);
  const groups = useAppSelector(state => state.breeds.groups);
  const groupsById = useAppSelector(state => state.breeds.groupsById);
  const syncMeta = useAppSelector(state => state.breeds.syncMeta);
  const isOnline = useAppSelector(state => state.breeds.isOnline);
  const hydrated = useAppSelector(state => state.breeds.hydrated);
  const filters = useAppSelector(state => state.filters);

  const [triggerSync, { isLoading: isMutationSyncing }] =
    useSyncAllBreedsMutation();
  const [searchInput, setSearchInput] = useState(filters.searchQuery);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [isLoadingWindow, setIsLoadingWindow] = useState(false);
  const listRef = useRef<React.ComponentRef<typeof FlashList<BreedListItem>>>(
    null,
  );
  const categoryScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const categoryBarWidthRef = useRef(0);
  const categoryContentWidthRef = useRef(0);
  const pillLayoutsRef = useRef<Record<string, { x: number; width: number }>>(
    {},
  );
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSyncing = isMutationSyncing || syncMeta.status === 'syncing';
  const isPullRefreshing = isSyncing && allBreeds.length > 0;

  // Debounced search query synchronization into Redux filters
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.searchQuery) {
        dispatch(setSearchQuery(searchInput));
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, filters.searchQuery, dispatch]);

  // Reset paginated window to 48 items whenever category or filters change
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
    setIsLoadingWindow(false);
    if (loadTimerRef.current) {
      clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
  }, [filters]);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
      }
    };
  }, []);

  const sortedGroups = useMemo(() => {
    const baseSorted = [...groups].sort((a, b) => a.name.localeCompare(b.name));
    if (filters.groupIds.length < 2) {
      return baseSorted;
    }
    const selectedSet = new Set(filters.groupIds);
    const selected = baseSorted.filter(g => selectedSet.has(g.id));
    const unselected = baseSorted.filter(g => !selectedSet.has(g.id));
    return [...selected, ...unselected];
  }, [groups, filters.groupIds]);

  const nonGroupFilteredBreeds = useMemo(
    () =>
      filterBreedSummaries(allBreeds, {
        ...filters,
        groupIds: [],
      }),
    [allBreeds, filters],
  );

  const countByGroupId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const breed of nonGroupFilteredBreeds) {
      counts.set(breed.groupId, (counts.get(breed.groupId) ?? 0) + 1);
    }
    return counts;
  }, [nonGroupFilteredBreeds]);

  const filteredBreeds = useMemo(
    () => filterBreedSummaries(allBreeds, filters),
    [allBreeds, filters],
  );

  // Order breeds by category (groupName A-Z, then breed name A-Z) before slicing
  // 48-item windows so scrolling down only appends to the bottom with zero jumps.
  const groupOrderedBreeds = useMemo(
    () =>
      [...filteredBreeds].sort((a, b) => {
        const groupCmp = a.groupName.localeCompare(b.groupName);
        return groupCmp !== 0 ? groupCmp : a.name.localeCompare(b.name);
      }),
    [filteredBreeds],
  );

  const hasMoreWindow = visibleLimit < groupOrderedBreeds.length;

  const windowedBreeds = useMemo(
    () => groupOrderedBreeds.slice(0, visibleLimit),
    [groupOrderedBreeds, visibleLimit],
  );

  const listItems = useMemo(
    () => buildGroupedListItems(windowedBreeds),
    [windowedBreeds],
  );

  const stickyIndices = useMemo(() => {
    const indices: number[] = [];
    listItems.forEach((item, index) => {
      if (item.type === 'header') {
        indices.push(index);
      }
    });
    return indices;
  }, [listItems]);

  const activeFilterCount = useMemo(
    () => countActiveFilters(filters),
    [filters],
  );

  const traitLabelMap = useMemo(() => {
    const map = new Map<FilterableTraitKey, string>();
    for (const item of FILTERABLE_TRAIT_OPTIONS) {
      map.set(item.key, item.label);
    }
    return map;
  }, []);

  const handleRefresh = useCallback(() => {
    if (!isSyncing) {
      void triggerSync();
    }
  }, [isSyncing, triggerSync]);

  const scrollCategoryToCenter = useCallback((key: string) => {
    const layout = pillLayoutsRef.current[key];
    const containerW = categoryBarWidthRef.current;
    if (!layout || containerW <= 0) {
      return;
    }
    const contentW = categoryContentWidthRef.current;
    const rawTargetX = layout.x + layout.width / 2 - containerW / 2;
    const maxScrollX = contentW > 0 ? Math.max(0, contentW - containerW) : rawTargetX;
    const clampedX = Math.max(0, Math.min(maxScrollX, rawTargetX));
    categoryScrollRef.current?.scrollTo({ x: clampedX, animated: true });
  }, []);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      if (filters.groupIds.length >= 2) {
        categoryScrollRef.current?.scrollTo({ x: 0, animated: true });
        return;
      }
      const targetKey =
        filters.groupIds.length === 0
          ? '__all__'
          : (filters.groupIds[0] ?? '__all__');
      scrollCategoryToCenter(targetKey);
    });
    return () => cancelAnimationFrame(rafId);
  }, [filters.groupIds, scrollCategoryToCenter]);

  const handleSelectCategory = useCallback(
    (groupId: string | null) => {
      if (groupId === null) {
        dispatch(setSelectedGroups([]));
      } else if (
        filters.groupIds.length === 1 &&
        filters.groupIds[0] === groupId
      ) {
        dispatch(setSelectedGroups([]));
      } else {
        dispatch(setSelectedGroups([groupId]));
      }
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    },
    [dispatch, filters.groupIds],
  );

  const handleLoadMore = useCallback(() => {
    if (isLoadingWindow || !hasMoreWindow) {
      return;
    }
    setIsLoadingWindow(true);
    loadTimerRef.current = setTimeout(() => {
      setVisibleLimit(prev =>
        Math.min(groupOrderedBreeds.length, prev + PAGE_SIZE),
      );
      setIsLoadingWindow(false);
      loadTimerRef.current = null;
    }, 120);
  }, [groupOrderedBreeds.length, hasMoreWindow, isLoadingWindow]);

  const handleNavigateToDetail = useCallback(
    (breedId: string, breedName: string) => {
      navigation.navigate('BreedDetail', { breedId, breedName });
    },
    [navigation],
  );

  const handleOpenFilters = useCallback(() => {
    navigation.navigate('BreedFilters');
  }, [navigation]);

  const handleClearAll = useCallback(() => {
    setSearchInput('');
    dispatch(resetFilters());
  }, [dispatch]);

  const renderItem = useCallback<ListRenderItem<BreedListItem>>(
    ({ item }) => {
      if (item.type === 'header') {
        return (
          <GroupHeader
            groupName={item.groupName}
            count={item.count}
            theme={theme}
          />
        );
      }
      return (
        <BreedRow
          breedId={item.breedId}
          theme={theme}
          onPress={handleNavigateToDetail}
        />
      );
    },
    [theme, handleNavigateToDetail],
  );

  const keyExtractor = useCallback((item: BreedListItem) => item.id, []);
  const getItemType = useCallback((item: BreedListItem) => item.type, []);

  const renderFooter = useCallback(() => {
    if (groupOrderedBreeds.length === 0) {
      return null;
    }

    const totalPages = Math.max(
      1,
      Math.ceil(groupOrderedBreeds.length / PAGE_SIZE),
    );
    const currentPage = Math.min(
      totalPages,
      Math.ceil(windowedBreeds.length / PAGE_SIZE),
    );

    if (isLoadingWindow) {
      return (
        <View
          style={[
            styles.footerLoader,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.border,
            },
          ]}
          accessibilityLabel="Loading more dog breeds">
          <ActivityIndicator size="small" color={theme.colors.accent} />
          <Text
            style={[styles.footerText, { color: theme.colors.textSecondary }]}>
            Loading page {Math.min(totalPages, currentPage + 1)} of {totalPages}{' '}
            ({windowedBreeds.length} / {groupOrderedBreeds.length})...
          </Text>
        </View>
      );
    }

    if (hasMoreWindow) {
      return (
        <View
          style={[
            styles.footerLoader,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.border,
            },
          ]}>
          <Pressable
            onPress={handleLoadMore}
            accessibilityRole="button"
            accessibilityLabel={`Load page ${currentPage + 1} of ${totalPages}`}
            style={[
              styles.loadMoreBtn,
              {
                backgroundColor: theme.colors.accentSoft,
                borderColor: theme.colors.accent,
              },
            ]}>
            <Text style={[styles.loadMoreText, { color: theme.colors.accent }]}>
              Load Page {currentPage + 1} of {totalPages} (
              {windowedBreeds.length} / {groupOrderedBreeds.length})
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.footerComplete}>
        <Text
          style={[styles.footerCompleteText, { color: theme.colors.textMuted }]}>
          Showing all {groupOrderedBreeds.length} breeds ({totalPages}{' '}
          {totalPages === 1 ? 'page' : 'pages'})
        </Text>
      </View>
    );
  }, [
    groupOrderedBreeds.length,
    handleLoadMore,
    hasMoreWindow,
    isLoadingWindow,
    theme,
    windowedBreeds.length,
  ]);

  const renderEmpty = () => {
    if (!hydrated || (isSyncing && allBreeds.length === 0)) {
      return (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
          <Text
            style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}>
            {STRINGS.syncingLabel}
          </Text>
        </View>
      );
    }

    if (allBreeds.length === 0) {
      return (
        <View style={styles.centerBox}>
          <Text
            style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
            {STRINGS.initialSyncTitle}
          </Text>
          <Text
            style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}>
            {STRINGS.initialSyncSubtitle}
          </Text>
          <Pressable
            onPress={() => void triggerSync()}
            accessibilityRole="button"
            style={[styles.ctaButton, { backgroundColor: theme.colors.accent }]}>
            <Text style={[styles.ctaText, { color: theme.colors.accentText }]}>
              {STRINGS.retry}
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.centerBox}>
        <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>
          {STRINGS.emptyTitle}
        </Text>
        <Text
          style={[styles.emptySubtitle, { color: theme.colors.textSecondary }]}>
          {STRINGS.emptySubtitle}
        </Text>
        <Pressable
          onPress={handleClearAll}
          accessibilityRole="button"
          style={[styles.ctaButton, { backgroundColor: theme.colors.accent }]}>
          <Text style={[styles.ctaText, { color: theme.colors.accentText }]}>
            {STRINGS.clearFilters}
          </Text>
        </Pressable>
      </View>
    );
  };

  const activeTraitEntries = Object.entries(filters.traitThresholds) as Array<
    [FilterableTraitKey, number | undefined]
  >;

  const hasNonGroupFilters =
    filters.sizeBands.length > 0 ||
    filters.coatLengths.length > 0 ||
    filters.hypoallergenic !== null ||
    activeTraitEntries.some(([, v]) => typeof v === 'number' && v > 1);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View
        style={[
          styles.searchBarRow,
          {
            backgroundColor: theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}>
        <View
          style={[
            styles.searchInputWrap,
            {
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
            },
          ]}>
          <Search size={16} color={theme.colors.textMuted} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder={STRINGS.searchPlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.searchInput, { color: theme.colors.textPrimary }]}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            accessibilityLabel="Search dog breeds"
          />
          {searchInput.length > 0 ? (
            <Pressable
              onPress={() => setSearchInput('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clearSearchBtn}>
              <X size={16} color={theme.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={handleOpenFilters}
          accessibilityRole="button"
          accessibilityLabel={`Open filters screen, ${activeFilterCount} active`}
          style={[
            styles.filterBtn,
            {
              backgroundColor:
                activeFilterCount > 0
                  ? theme.colors.accent
                  : theme.colors.surfaceMuted,
              borderColor:
                activeFilterCount > 0
                  ? theme.colors.accent
                  : theme.colors.border,
            },
          ]}>
          <SlidersHorizontal
            size={15}
            color={
              activeFilterCount > 0
                ? theme.colors.accentText
                : theme.colors.textPrimary
            }
          />
          <Text
            style={[
              styles.filterBtnText,
              {
                color:
                  activeFilterCount > 0
                    ? theme.colors.accentText
                    : theme.colors.textPrimary,
              },
            ]}>
            {activeFilterCount > 0
              ? `${STRINGS.filtersButton} (${activeFilterCount})`
              : STRINGS.filtersButton}
          </Text>
        </Pressable>
      </View>

      {/* Horizontal Category Switcher */}
      {sortedGroups.length > 0 ? (
        <ScrollView
          ref={categoryScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={e => {
            categoryBarWidthRef.current = e.nativeEvent.layout.width;
          }}
          onContentSizeChange={width => {
            categoryContentWidthRef.current = width;
          }}
          style={[
            styles.categoryBar,
            {
              backgroundColor: theme.colors.surface,
              borderBottomColor: theme.colors.border,
            },
          ]}
          contentContainerStyle={styles.categoryContent}
          accessibilityRole="tablist"
          accessibilityLabel="Breed categories">
          <Pressable
            onPress={() => handleSelectCategory(null)}
            onLayout={e => {
              pillLayoutsRef.current.__all__ = {
                x: e.nativeEvent.layout.x,
                width: e.nativeEvent.layout.width,
              };
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: filters.groupIds.length === 0 }}
            style={[
              styles.categoryPill,
              {
                backgroundColor:
                  filters.groupIds.length === 0
                    ? theme.colors.accent
                    : theme.colors.surfaceMuted,
                borderColor:
                  filters.groupIds.length === 0
                    ? theme.colors.accent
                    : theme.colors.border,
              },
            ]}>
            <Layers
              size={13}
              color={
                filters.groupIds.length === 0
                  ? theme.colors.accentText
                  : theme.colors.textSecondary
              }
            />
            <Text
              style={[
                styles.categoryPillText,
                {
                  color:
                    filters.groupIds.length === 0
                      ? theme.colors.accentText
                      : theme.colors.textPrimary,
                },
              ]}>
              All ({nonGroupFilteredBreeds.length})
            </Text>
          </Pressable>

          {sortedGroups.map(group => {
            const active = filters.groupIds.includes(group.id);
            const liveCount =
              countByGroupId.get(group.id) ??
              (allBreeds.length === 0 ? group.breedCount : 0);
            return (
              <Pressable
                key={group.id}
                onPress={() => handleSelectCategory(group.id)}
                onLayout={e => {
                  pillLayoutsRef.current[group.id] = {
                    x: e.nativeEvent.layout.x,
                    width: e.nativeEvent.layout.width,
                  };
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: active
                      ? theme.colors.accent
                      : theme.colors.surfaceMuted,
                    borderColor: active
                      ? theme.colors.accent
                      : theme.colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.categoryPillText,
                    {
                      color: active
                        ? theme.colors.accentText
                        : theme.colors.textPrimary,
                    },
                  ]}>
                  {formatShortGroupName(group.name)} ({liveCount})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {hasNonGroupFilters || filters.groupIds.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[
            styles.activeChipsBar,
            {
              backgroundColor: theme.colors.surface,
              borderBottomColor: theme.colors.border,
            },
          ]}
          contentContainerStyle={styles.activeChipsContent}>
          {filters.groupIds.length > 1
            ? filters.groupIds.map(groupId => (
                <Pressable
                  key={`g-${groupId}`}
                  onPress={() => dispatch(toggleGroupFilter(groupId))}
                  style={[
                    styles.activeChip,
                    { backgroundColor: theme.colors.accentSoft },
                  ]}>
                  <Text
                    style={[
                      styles.activeChipText,
                      { color: theme.colors.accent },
                    ]}>
                    {groupsById[groupId]?.name ?? 'Group'}
                  </Text>
                  <X size={12} color={theme.colors.accent} />
                </Pressable>
              ))
            : null}
          {filters.sizeBands.map(size => (
            <Pressable
              key={`s-${size}`}
              onPress={() => dispatch(toggleSizeBandFilter(size))}
              style={[
                styles.activeChip,
                { backgroundColor: theme.colors.accentSoft },
              ]}>
              <Text style={[styles.activeChipText, { color: theme.colors.accent }]}>
                Size: {size}
              </Text>
              <X size={12} color={theme.colors.accent} />
            </Pressable>
          ))}
          {filters.coatLengths.map(coat => (
            <Pressable
              key={`c-${coat}`}
              onPress={() => dispatch(toggleCoatLengthFilter(coat))}
              style={[
                styles.activeChip,
                { backgroundColor: theme.colors.accentSoft },
              ]}>
              <Text style={[styles.activeChipText, { color: theme.colors.accent }]}>
                Coat: {coat}
              </Text>
              <X size={12} color={theme.colors.accent} />
            </Pressable>
          ))}
          {filters.hypoallergenic !== null ? (
            <Pressable
              onPress={() => dispatch(setHypoallergenicFilter(null))}
              style={[
                styles.activeChip,
                { backgroundColor: theme.colors.accentSoft },
              ]}>
              <Text style={[styles.activeChipText, { color: theme.colors.accent }]}>
                {filters.hypoallergenic ? 'Hypoallergenic' : 'Non-hypoallergenic'}
              </Text>
              <X size={12} color={theme.colors.accent} />
            </Pressable>
          ) : null}
          {activeTraitEntries.map(([traitKey, minScore]) =>
            typeof minScore === 'number' && minScore > 1 ? (
              <Pressable
                key={`t-${traitKey}`}
                onPress={() =>
                  dispatch(setTraitThreshold({ key: traitKey, minScore: null }))
                }
                style={[
                  styles.activeChip,
                  { backgroundColor: theme.colors.accentSoft },
                ]}>
                <Text
                  style={[styles.activeChipText, { color: theme.colors.accent }]}>
                  {traitLabelMap.get(traitKey) ?? traitKey} {minScore}+
                </Text>
                <X size={12} color={theme.colors.accent} />
              </Pressable>
            ) : null,
          )}
          <Pressable
            onPress={handleClearAll}
            style={[
              styles.activeChip,
              { backgroundColor: theme.colors.surfaceMuted },
            ]}>
            <Text
              style={[styles.activeChipText, { color: theme.colors.textSecondary }]}>
              {STRINGS.clearFilters}
            </Text>
          </Pressable>
        </ScrollView>
      ) : null}

      <SyncStatusBanner
        syncMeta={syncMeta}
        isOnline={isOnline}
        totalVisibleCount={windowedBreeds.length}
        totalCachedCount={groupOrderedBreeds.length}
        theme={theme}
        onRetry={handleRefresh}
      />

      <FlashList
        ref={listRef}
        data={listItems}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        getItemType={getItemType}
        drawDistance={1200}
        overrideProps={FLASHLIST_OVERRIDE_PROPS}
        stickyHeaderIndices={stickyIndices}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListFooterComponent={renderFooter}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.accent}
            title="Refreshing breeds..."
            titleColor={theme.colors.textSecondary}
            colors={[theme.colors.accent]}
            progressBackgroundColor={theme.colors.surface}
            progressViewOffset={12}
          />
        }
        ListEmptyComponent={renderEmpty}
        keyboardDismissMode="on-drag"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  clearSearchBtn: {
    paddingLeft: 4,
  },
  filterBtn: {
    height: 42,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  categoryBar: {
    maxHeight: 50,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  categoryContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  activeChipsBar: {
    maxHeight: 46,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  activeChipsContent: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    gap: 8,
    alignItems: 'center',
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  activeChipText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  centerBox: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  ctaButton: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  ctaText: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  loadMoreBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  loadMoreText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footerComplete: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  footerCompleteText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
