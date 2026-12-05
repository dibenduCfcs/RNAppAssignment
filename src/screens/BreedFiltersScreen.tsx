import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RotateCcw } from 'lucide-react-native';
import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DropdownOption,
  MultiSelectDropdown,
} from '../components/MultiSelectDropdown';
import { getTheme } from '../config/theme';
import { selectAllBreedSummaries } from '../redux/breedsSlice';
import { replaceFilters } from '../redux/filtersSlice';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { STATIC_FILTER_CONFIG } from '../static/filters';
import { STRINGS } from '../static/strings';
import {
  BreedFilters,
  CoatLengthFilter,
  FilterableTraitKey,
  SizeBand,
} from '../types/breed';
import { RootStackParamList } from '../types/navigation';
import {
  countActiveFilters,
  filterBreedSummaries,
} from '../utils/breedFiltering';

type Props = NativeStackScreenProps<RootStackParamList, 'BreedFilters'>;

export const BreedFiltersScreen: React.FC<Props> = ({ navigation }) => {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);

  const dispatch = useAppDispatch();
  const initialFilters = useAppSelector(state => state.filters);
  const groups = useAppSelector(state => state.breeds.groups);
  const allBreeds = useAppSelector(selectAllBreedSummaries);

  const [draft, setDraft] = useState<BreedFilters>(() => ({
    ...initialFilters,
    groupIds: [...initialFilters.groupIds],
    sizeBands: [...initialFilters.sizeBands],
    coatLengths: [...initialFilters.coatLengths],
    traitThresholds: { ...initialFilters.traitThresholds },
  }));

  const handleReset = useCallback(() => {
    setDraft(prev => ({
      searchQuery: prev.searchQuery,
      groupIds: [],
      sizeBands: [],
      coatLengths: [],
      hypoallergenic: null,
      traitThresholds: {},
    }));
  }, []);

  const renderHeaderRight = useCallback(
    () => (
      <Pressable
        onPress={handleReset}
        accessibilityRole="button"
        accessibilityLabel={STRINGS.clearFilters}
        style={styles.headerResetBtn}>
        <RotateCcw size={14} color={theme.colors.accent} />
        <Text style={[styles.headerResetText, { color: theme.colors.accent }]}>
          {STRINGS.clearFilters}
        </Text>
      </Pressable>
    ),
    [handleReset, theme.colors.accent],
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: renderHeaderRight,
    });
  }, [navigation, renderHeaderRight]);

  const groupOptions = useMemo<DropdownOption<string>[]>(
    () =>
      groups.map(group => ({
        value: group.id,
        label: group.name,
        subtitle: `${group.breedCount} breeds`,
      })),
    [groups],
  );

  const sizeOptions = useMemo<DropdownOption<SizeBand>[]>(
    () =>
      STATIC_FILTER_CONFIG.sizeBands.map(opt => ({
        value: opt.key,
        label: opt.label,
        subtitle: opt.rangeLabel,
      })),
    [],
  );

  const coatOptions = useMemo<DropdownOption<CoatLengthFilter>[]>(
    () =>
      STATIC_FILTER_CONFIG.coatLengths.map(opt => ({
        value: opt.key,
        label: opt.label,
      })),
    [],
  );

  const previewCount = useMemo(
    () => filterBreedSummaries(allBreeds, draft).length,
    [allBreeds, draft],
  );

  const activeCount = useMemo(() => countActiveFilters(draft), [draft]);

  const handleSetTrait = (key: FilterableTraitKey, score: number) => {
    setDraft(prev => {
      const nextThresholds = { ...prev.traitThresholds };
      if (score <= 1 || nextThresholds[key] === score) {
        delete nextThresholds[key];
      } else {
        nextThresholds[key] = score;
      }
      return { ...prev, traitThresholds: nextThresholds };
    });
  };

  const handleApply = () => {
    dispatch(replaceFilters(draft));
    navigation.goBack();
  };

  return (
    <SafeAreaView
      edges={['bottom']}
      style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <Text
          style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
          DISCOVERY FILTERS
        </Text>

        <View style={styles.dropdownStack}>
          <MultiSelectDropdown
            label="Breed Group"
            placeholder="All 9 breed groups"
            options={groupOptions}
            selectedValues={draft.groupIds}
            theme={theme}
            searchable
            onChange={groupIds => setDraft(prev => ({ ...prev, groupIds }))}
          />

          <MultiSelectDropdown
            label="Size Band"
            placeholder="Small to Giant"
            options={sizeOptions}
            selectedValues={draft.sizeBands}
            theme={theme}
            onChange={sizeBands => setDraft(prev => ({ ...prev, sizeBands }))}
          />

          <MultiSelectDropdown
            label="Coat Length / Type"
            placeholder="Short, Medium, Long, Wire"
            options={coatOptions}
            selectedValues={draft.coatLengths}
            theme={theme}
            onChange={coatLengths =>
              setDraft(prev => ({ ...prev, coatLengths }))
            }
          />
        </View>

        {/* Hypoallergenic Radio Group */}
        <Text
          style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
          ALLERGY PREFERENCE
        </Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Allergy preference"
          style={[
            styles.radioGroupCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}>
          {STATIC_FILTER_CONFIG.hypoallergenicOptions.map((opt, index) => {
            const active = draft.hypoallergenic === opt.key;
            const isLast =
              index === STATIC_FILTER_CONFIG.hypoallergenicOptions.length - 1;
            return (
              <Pressable
                key={String(opt.key)}
                onPress={() =>
                  setDraft(prev => ({ ...prev, hypoallergenic: opt.key }))
                }
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.radioRow,
                  !isLast
                    ? [
                        styles.radioRowDivider,
                        { borderBottomColor: theme.colors.border },
                      ]
                    : null,
                  active
                    ? { backgroundColor: theme.colors.accentSoft }
                    : pressed
                      ? { backgroundColor: theme.colors.surfaceMuted }
                      : null,
                ]}>
                <View
                  style={[
                    styles.radioOuter,
                    {
                      borderColor: active
                        ? theme.colors.accent
                        : theme.colors.border,
                    },
                  ]}>
                  {active ? (
                    <View
                      style={[
                        styles.radioInner,
                        { backgroundColor: theme.colors.accent },
                      ]}
                    />
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.radioLabel,
                    active ? styles.radioLabelActive : null,
                    {
                      color: active
                        ? theme.colors.accent
                        : theme.colors.textPrimary,
                    },
                  ]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Trait Thresholds */}
        <Text
          style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
          MINIMUM TRAIT SCORES
        </Text>
        <View style={styles.traitsList}>
          {STATIC_FILTER_CONFIG.traitThresholds.map(trait => {
            const current = draft.traitThresholds[trait.key] ?? 1;
            return (
              <View
                key={trait.key}
                style={[
                  styles.traitCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <View style={styles.traitHeader}>
                  <Text
                    style={[
                      styles.traitLabel,
                      { color: theme.colors.textPrimary },
                    ]}>
                    {trait.label}
                  </Text>
                  <Text
                    style={[styles.traitValue, { color: theme.colors.accent }]}>
                    {current > 1 ? `>= ${current} / 5` : 'Any'}
                  </Text>
                </View>

                <View style={styles.thresholdRow}>
                  {[1, 2, 3, 4, 5].map(score => {
                    const active = current === score;
                    return (
                      <Pressable
                        key={score}
                        onPress={() => handleSetTrait(trait.key, score)}
                        accessibilityRole="button"
                        accessibilityLabel={`${trait.label} minimum ${score}`}
                        style={[
                          styles.scoreBtn,
                          {
                            backgroundColor: active
                              ? theme.colors.accent
                              : theme.colors.surfaceMuted,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.scoreText,
                            {
                              color: active
                                ? theme.colors.accentText
                                : theme.colors.textPrimary,
                            },
                          ]}>
                          {score === 1 ? 'Any' : `${score}+`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
          },
        ]}>
        <Pressable
          onPress={handleApply}
          accessibilityRole="button"
          accessibilityLabel={`Show ${previewCount} matching breeds`}
          style={[styles.applyBtn, { backgroundColor: theme.colors.accent }]}>
          <Text style={[styles.applyBtnText, { color: theme.colors.accentText }]}>
            {activeCount > 0
              ? `Show ${previewCount} Breeds (${activeCount} active)`
              : `Show All ${previewCount} Breeds`}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  headerResetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  headerResetText: {
    fontSize: 15,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 8,
  },
  dropdownStack: {
    gap: 10,
  },
  radioGroupCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  radioRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  radioLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  radioLabelActive: {
    fontWeight: '700',
  },
  traitsList: {
    gap: 10,
  },
  traitCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  traitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  traitLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  traitValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  thresholdRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  applyBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  applyBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
