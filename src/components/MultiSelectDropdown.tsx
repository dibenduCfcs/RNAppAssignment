import {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetFlatList,
  BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppTheme } from '../config/theme';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  subtitle?: string;
}

interface MultiSelectDropdownProps<T extends string> {
  label: string;
  placeholder: string;
  options: ReadonlyArray<DropdownOption<T>>;
  selectedValues: readonly T[];
  theme: AppTheme;
  searchable?: boolean;
  onChange: (nextValues: T[]) => void;
}

export function MultiSelectDropdown<T extends string>({
  label,
  placeholder,
  options,
  selectedValues,
  theme,
  searchable = false,
  onChange,
}: MultiSelectDropdownProps<T>): React.JSX.Element {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [query, setQuery] = useState('');

  const snapPoints = useMemo(
    () => (searchable ? ['62%', '85%'] : ['50%', '72%']),
    [searchable],
  );

  const selectedLabels = useMemo(() => {
    const labelMap = new Map<T, string>();
    for (const opt of options) {
      labelMap.set(opt.value, opt.label);
    }
    return selectedValues
      .map(val => labelMap.get(val))
      .filter((item): item is string => Boolean(item));
  }, [options, selectedValues]);

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return options;
    }
    return options.filter(
      opt =>
        opt.label.toLowerCase().includes(normalized) ||
        (opt.subtitle?.toLowerCase().includes(normalized) ?? false),
    );
  }, [options, query]);

  const handleOpen = useCallback(() => {
    setQuery('');
    sheetRef.current?.present();
  }, []);

  const handleClose = useCallback(() => {
    sheetRef.current?.dismiss();
  }, []);

  const handleToggleValue = useCallback(
    (value: T) => {
      if (selectedValues.includes(value)) {
        onChange(selectedValues.filter(item => item !== value));
      } else {
        onChange([...selectedValues, value]);
      }
    },
    [selectedValues, onChange],
  );

  const handleClear = useCallback(() => {
    onChange([]);
  }, [onChange]);

  const handleSelectAll = useCallback(() => {
    onChange(options.map(opt => opt.value));
  }, [options, onChange]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  const renderOption = useCallback(
    ({ item }: { item: DropdownOption<T> }) => {
      const checked = selectedValues.includes(item.value);
      return (
        <Pressable
          onPress={() => handleToggleValue(item.value)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          style={({ pressed }) => [
            styles.optionRow,
            {
              backgroundColor: checked
                ? theme.colors.accentSoft
                : pressed
                  ? theme.colors.surfaceMuted
                  : theme.colors.surface,
              borderBottomColor: theme.colors.border,
            },
          ]}>
          <View style={styles.optionTextWrap}>
            <Text
              style={[
                styles.optionLabel,
                {
                  color: checked
                    ? theme.colors.accent
                    : theme.colors.textPrimary,
                },
              ]}>
              {item.label}
            </Text>
            {item.subtitle ? (
              <Text
                style={[
                  styles.optionSubtitle,
                  { color: theme.colors.textMuted },
                ]}>
                {item.subtitle}
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.checkbox,
              checked ? null : styles.checkboxUnchecked,
              {
                borderColor: checked
                  ? theme.colors.accent
                  : theme.colors.border,
              },
              checked ? { backgroundColor: theme.colors.accent } : null,
            ]}>
            {checked ? (
              <Check
                size={14}
                strokeWidth={3}
                color={theme.colors.accentText}
              />
            ) : null}
          </View>
        </Pressable>
      );
    },
    [handleToggleValue, selectedValues, theme],
  );

  const allSelected =
    options.length > 0 && selectedValues.length === options.length;

  return (
    <View style={styles.fieldWrapper}>
      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`${label} multi-select dropdown, ${selectedValues.length} selected`}
        style={({ pressed }) => [
          styles.triggerCard,
          {
            backgroundColor: pressed
              ? theme.colors.surfaceMuted
              : theme.colors.surface,
            borderColor:
              selectedValues.length > 0
                ? theme.colors.accent
                : theme.colors.border,
          },
        ]}>
        <View style={styles.triggerHeader}>
          <Text
            style={[styles.triggerLabel, { color: theme.colors.textPrimary }]}
            numberOfLines={1}
            ellipsizeMode="tail">
            {label}
            {selectedLabels.length === 0 ? (
              <Text
                style={[
                  styles.inlinePlaceholder,
                  { color: theme.colors.textMuted },
                ]}>
                {` (${placeholder})`}
              </Text>
            ) : null}
          </Text>
          <View style={styles.triggerRight}>
            {selectedValues.length > 0 ? (
              <View
                style={[
                  styles.countPill,
                  { backgroundColor: theme.colors.accentSoft },
                ]}>
                <Text
                  style={[styles.countText, { color: theme.colors.accent }]}>
                  {selectedValues.length} selected
                </Text>
              </View>
            ) : null}
            <ChevronDown size={18} color={theme.colors.textMuted} />
          </View>
        </View>

        {selectedLabels.length > 0 ? (
          <View style={styles.selectedPreviewRow}>
            {selectedLabels.slice(0, 4).map(text => (
              <View
                key={text}
                style={[
                  styles.previewChip,
                  { backgroundColor: theme.colors.surfaceMuted },
                ]}>
                <Text
                  style={[
                    styles.previewChipText,
                    { color: theme.colors.textPrimary },
                  ]}
                  numberOfLines={1}>
                  {text}
                </Text>
              </View>
            ))}
            {selectedLabels.length > 4 ? (
              <View
                style={[
                  styles.previewChip,
                  { backgroundColor: theme.colors.accentSoft },
                ]}>
                <Text
                  style={[
                    styles.previewChipText,
                    { color: theme.colors.accent },
                  ]}>
                  +{selectedLabels.length - 4} more
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </Pressable>

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={[
          styles.sheetBg,
          { backgroundColor: theme.colors.surface },
        ]}
        handleIndicatorStyle={[
          styles.sheetHandle,
          { backgroundColor: theme.colors.border },
        ]}>
        <View
          style={[
            styles.sheetHeader,
            { borderBottomColor: theme.colors.border },
          ]}>
          <Pressable
            onPress={allSelected ? handleClear : handleSelectAll}
            accessibilityRole="button">
            <Text style={[styles.sheetAction, { color: theme.colors.accent }]}>
              {allSelected ? 'Clear All' : 'Select All'}
            </Text>
          </Pressable>
          <Text style={[styles.sheetTitle, { color: theme.colors.textPrimary }]}>
            {label}
          </Text>
          <Pressable onPress={handleClose} accessibilityRole="button">
            <Text style={[styles.sheetAction, { color: theme.colors.accent }]}>
              Done
            </Text>
          </Pressable>
        </View>

        {searchable ? (
          <View
            style={[
              styles.searchWrap,
              {
                backgroundColor: theme.colors.surfaceMuted,
                borderColor: theme.colors.border,
              },
            ]}>
            <Search size={16} color={theme.colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={`Search ${label.toLowerCase()}...`}
              placeholderTextColor={theme.colors.textMuted}
              style={[styles.searchInput, { color: theme.colors.textPrimary }]}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear dropdown search">
                <X size={15} color={theme.colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <BottomSheetFlatList
          data={filteredOptions}
          keyExtractor={(item: DropdownOption<T>) => item.value}
          renderItem={renderOption}
          contentContainerStyle={styles.sheetListContent}
        />
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldWrapper: {
    width: '100%',
  },
  triggerCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  triggerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  triggerLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  inlinePlaceholder: {
    fontSize: 13,
    fontWeight: '400',
  },
  triggerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chevron: {
    fontSize: 16,
    fontWeight: '700',
  },
  selectedPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  previewChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  previewChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sheetAction: {
    fontSize: 14,
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  sheetListContent: {
    paddingBottom: 32,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionTextWrap: {
    flex: 1,
    gap: 2,
    marginRight: 12,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  optionSubtitle: {
    fontSize: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxUnchecked: {
    backgroundColor: 'transparent',
  },
  sheetBg: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  sheetHandle: {
    width: 44,
  },
  checkmark: {
    fontSize: 13,
    fontWeight: '800',
  },
});
