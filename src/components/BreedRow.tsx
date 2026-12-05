import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getSizeBadgeShortLabel } from '../assets';
import { ROW_ITEM_HEIGHT } from '../config/constants';
import { AppTheme } from '../config/theme';
import { selectBreedSummaryById } from '../redux/breedsSlice';
import { useAppSelector } from '../redux/store';
import { CachedImage } from './CachedImage';

interface BreedRowProps {
  breedId: string;
  theme: AppTheme;
  onPress: (breedId: string, breedName: string) => void;
}

export const BreedRow: React.FC<BreedRowProps> = React.memo(
  ({ breedId, theme, onPress }) => {
    const breed = useAppSelector(state => selectBreedSummaryById(state, breedId));

    if (!breed) {
      return null;
    }

    const coatDisplay =
      breed.coatType === 'wire'
        ? 'Wire'
        : breed.coatLength
          ? breed.coatLength.charAt(0).toUpperCase() + breed.coatLength.slice(1)
          : null;

    return (
      <Pressable
        onPress={() => onPress(breed.id, breed.name)}
        accessibilityRole="button"
        accessibilityLabel={`${breed.name}, ${breed.groupName}, ${breed.sizeBand} size${breed.hypoallergenic ? ', hypoallergenic' : ''}`}
        style={({ pressed }) => [
          styles.row,
          {
            height: ROW_ITEM_HEIGHT,
            backgroundColor: pressed
              ? theme.colors.surfaceMuted
              : theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}>
        <CachedImage
          imageId={breed.primaryImageId}
          remoteUrl={breed.primaryThumbUrl}
          variant="thumb"
          breedName={breed.name}
          theme={theme}
          style={styles.thumb}
        />

        <View style={styles.content}>
          <View style={styles.topLine}>
            <Text
              style={[styles.name, { color: theme.colors.textPrimary }]}
              numberOfLines={1}>
              {breed.name}
            </Text>
            <View
              style={[
                styles.sizeBadge,
                { backgroundColor: theme.colors.badgeBg },
              ]}>
              <Text
                style={[
                  styles.sizeBadgeText,
                  { color: theme.colors.textSecondary },
                ]}>
                {getSizeBadgeShortLabel(breed.sizeBand)}
              </Text>
            </View>
          </View>

          <Text
            style={[styles.meta, { color: theme.colors.textSecondary }]}
            numberOfLines={1}>
            {[
              breed.sizeBand.charAt(0).toUpperCase() + breed.sizeBand.slice(1),
              coatDisplay ? `${coatDisplay} coat` : null,
              breed.hypoallergenic ? 'Hypoallergenic' : null,
            ]
              .filter(Boolean)
              .join(' • ')}
          </Text>

          {breed.temperamentPreview.length > 0 ? (
            <View style={styles.tagsRow}>
              {breed.temperamentPreview.slice(0, 3).map(tag => (
                <View
                  key={tag}
                  style={[
                    styles.tagChip,
                    { backgroundColor: theme.colors.surfaceMuted },
                  ]}>
                  <Text
                    style={[styles.tagText, { color: theme.colors.textMuted }]}
                    numberOfLines={1}>
                    {tag}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <ChevronRight size={18} color={theme.colors.textMuted} style={styles.chevron} />
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    marginRight: 12,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  sizeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sizeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  tagChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
    textTransform: 'capitalize',
  },
  chevron: {
    marginLeft: 6,
  },
});
