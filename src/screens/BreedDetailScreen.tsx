import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  BarChart3,
  ExternalLink,
  Images,
  Info,
  Sparkles,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { useLazyRefreshBreedByIdQuery } from '../api/dogApi';
import { CachedImage } from '../components/CachedImage';
import { TraitScaleBar } from '../components/TraitScaleBar';
import { TRAIT_DESCRIPTORS } from '../config/constants';
import { getTheme } from '../config/theme';
import { selectBreedDetailById, upsertBreedDetail } from '../redux/breedsSlice';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { loadBreedDetailFromDb } from '../service/database';
import { imageCacheService } from '../service/imageCache';
import { STRINGS } from '../static/strings';
import { BreedDetail, BreedImage, ImageVariant } from '../types/breed';
import { RootStackParamList } from '../types/navigation';
import { formatRange } from '../utils/breedTransformers';

type Props = NativeStackScreenProps<RootStackParamList, 'BreedDetail'>;
type DetailTab = 'overview' | 'traits' | 'gallery';

const SCREEN_WIDTH = Dimensions.get('window').width;

export const BreedDetailScreen: React.FC<Props> = ({ route }) => {
  const { breedId } = route.params;
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);

  const dispatch = useAppDispatch();
  const detailFromStore = useAppSelector(state =>
    selectBreedDetailById(state, breedId),
  );
  const isOnline = useAppSelector(state => state.breeds.isOnline);
  const [triggerRefresh, { isFetching: isRefreshingDetail }] =
    useLazyRefreshBreedByIdQuery();

  const [dbDetail, setDbDetail] = useState<BreedDetail | null>(null);
  const [loadingDb, setLoadingDb] = useState(!detailFromStore);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [hdGalleryMode, setHdGalleryMode] = useState(false);

  const breed = detailFromStore ?? dbDetail;

  useEffect(() => {
    let active = true;
    if (!detailFromStore) {
      setLoadingDb(true);
      void loadBreedDetailFromDb(breedId).then(loaded => {
        if (active) {
          if (loaded) {
            setDbDetail(loaded);
            dispatch(upsertBreedDetail(loaded));
          }
          setLoadingDb(false);
        }
      });
    }

    if (isOnline) {
      void triggerRefresh(breedId);
    }

    return () => {
      active = false;
    };
  }, [breedId, detailFromStore, dispatch, isOnline, triggerRefresh]);

  // Pre-warm next gallery slide at medium resolution when Gallery tab is open
  useEffect(() => {
    if (activeTab !== 'gallery' || !breed || breed.images.length === 0) {
      return;
    }
    const nextImg = breed.images[galleryIndex + 1];
    if (nextImg) {
      void imageCacheService.resolveImageUri(
        nextImg.id,
        'medium',
        nextImg.medium,
      );
    }
  }, [activeTab, breed, galleryIndex]);

  if (loadingDb && !breed) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: theme.colors.background },
        ]}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }

  if (!breed) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: theme.colors.background },
        ]}>
        <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
          Breed details not found in local cache.
        </Text>
      </View>
    );
  }

  const heroImage = breed.images[0] ?? null;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Compact Hero Header */}
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}>
        <CachedImage
          imageId={heroImage?.id ?? breed.primaryImageId}
          remoteUrl={heroImage?.medium ?? breed.primaryThumbUrl}
          variant="medium"
          breedName={breed.name}
          theme={theme}
          style={styles.heroImage}
        />
        <View style={styles.heroMeta}>
          <Text style={[styles.heroGroup, { color: theme.colors.accent }]}>
            {breed.groupName}
          </Text>
          <Text style={[styles.heroName, { color: theme.colors.textPrimary }]}>
            {breed.name}
          </Text>
          <View style={styles.heroBadges}>
            <View
              style={[
                styles.badge,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}>
              <Text
                style={[styles.badgeText, { color: theme.colors.textSecondary }]}>
                {breed.sizeBand.toUpperCase()}
              </Text>
            </View>
            {breed.hypoallergenic ? (
              <View
                style={[
                  styles.badge,
                  styles.badgeWithIcon,
                  { backgroundColor: theme.colors.successSoft },
                ]}>
                <Sparkles size={11} color={theme.colors.success} />
                <Text
                  style={[styles.badgeText, { color: theme.colors.success }]}>
                  Hypoallergenic
                </Text>
              </View>
            ) : null}
            {isRefreshingDetail ? (
              <ActivityIndicator size="small" color={theme.colors.accent} />
            ) : null}
          </View>
        </View>
      </View>

      {/* Segmented Pill Tabs: Overview | Traits | Gallery */}
      <View
        style={[
          styles.tabsWrapper,
          {
            backgroundColor: theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}>
        <View
          style={[
            styles.tabsPillTrack,
            { backgroundColor: theme.colors.surfaceMuted },
          ]}
          accessibilityRole="tablist">
          {(['overview', 'traits', 'gallery'] as const).map(tab => {
            const active = activeTab === tab;
            const iconColor = active
              ? theme.colors.accent
              : theme.colors.textSecondary;
            const label =
              tab === 'gallery'
                ? `${STRINGS.tabs.gallery} (${breed.images.length})`
                : STRINGS.tabs[tab];
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.tabBtn,
                  active
                    ? [
                        styles.tabBtnActive,
                        { backgroundColor: theme.colors.surface },
                      ]
                    : null,
                ]}>
                {tab === 'overview' ? (
                  <Info size={14} color={iconColor} />
                ) : tab === 'traits' ? (
                  <BarChart3 size={14} color={iconColor} />
                ) : (
                  <Images size={14} color={iconColor} />
                )}
                <Text
                  style={[
                    styles.tabText,
                    { color: iconColor },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {activeTab === 'overview' ? (
        <ScrollView
          contentContainerStyle={styles.tabScroll}
          showsVerticalScrollIndicator={false}>
          {breed.description ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Text
                style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
                About
              </Text>
              <Text
                style={[styles.bodyText, { color: theme.colors.textSecondary }]}>
                {breed.description}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text
              style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
              Physical Specs & Life Span
            </Text>
            <SpecRow
              label="Life Span"
              value={formatRange(breed.life, 'years')}
              theme={theme}
            />
            <SpecRow
              label="Male Weight"
              value={formatRange(breed.maleWeight, 'kg')}
              theme={theme}
            />
            <SpecRow
              label="Female Weight"
              value={formatRange(breed.femaleWeight, 'kg')}
              theme={theme}
            />
            <SpecRow
              label="Male Height"
              value={formatRange(breed.maleHeight, 'cm')}
              theme={theme}
            />
            <SpecRow
              label="Female Height"
              value={formatRange(breed.femaleHeight, 'cm')}
              theme={theme}
            />
            <SpecRow
              label="Coat"
              value={
                [breed.coat?.length, breed.coat?.type]
                  .filter(Boolean)
                  .join(' / ') || 'Not specified'
              }
              theme={theme}
            />
            {breed.coat && breed.coat.colors.length > 0 ? (
              <SpecRow
                label="Colors"
                value={breed.coat.colors.join(', ')}
                theme={theme}
              />
            ) : null}
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text
              style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
              Origin & Recognition
            </Text>
            <SpecRow
              label="Country"
              value={breed.origin?.country ?? 'Not specified'}
              theme={theme}
            />
            <SpecRow
              label="Region"
              value={breed.origin?.region ?? 'Not specified'}
              theme={theme}
            />
            <SpecRow
              label="Era"
              value={breed.origin?.era ?? 'Not specified'}
              theme={theme}
            />
            <SpecRow
              label="Other Names"
              value={
                breed.otherNames.length > 0
                  ? breed.otherNames.join(', ')
                  : 'None listed'
              }
              theme={theme}
            />
            <SpecRow
              label="Recognized By"
              value={
                breed.recognizedBy.length > 0
                  ? breed.recognizedBy.join(', ')
                  : 'Not listed'
              }
              theme={theme}
            />
          </View>

          {breed.sources.length > 0 ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Text
                style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
                Sources
              </Text>
              {breed.sources.map(source => (
                <Pressable
                  key={source.url}
                  onPress={() => void Linking.openURL(source.url)}
                  accessibilityRole="link"
                  style={styles.linkRow}>
                  <ExternalLink size={13} color={theme.colors.accent} />
                  <Text
                    style={[styles.linkText, { color: theme.colors.accent }]}
                    numberOfLines={2}>
                    {source.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      ) : null}

      {activeTab === 'traits' ? (
        <ScrollView
          contentContainerStyle={styles.tabScroll}
          showsVerticalScrollIndicator={false}>
          {breed.traits.temperament.length > 0 ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Text
                style={[styles.cardTitle, { color: theme.colors.textPrimary }]}>
                Temperament
              </Text>
              <View style={styles.chipsWrap}>
                {breed.traits.temperament.map(tag => (
                  <View
                    key={tag}
                    style={[
                      styles.temperamentChip,
                      { backgroundColor: theme.colors.accentSoft },
                    ]}>
                    <Text
                      style={[
                        styles.temperamentText,
                        { color: theme.colors.accent },
                      ]}>
                      {tag}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.traitsStack}>
            {TRAIT_DESCRIPTORS.map(descriptor => (
              <TraitScaleBar
                key={descriptor.key}
                descriptor={descriptor}
                value={breed.traits[descriptor.key]}
                theme={theme}
              />
            ))}
          </View>
        </ScrollView>
      ) : null}

      {activeTab === 'gallery' ? (
        <View style={styles.galleryContainer}>
          {breed.images.length === 0 ? (
            <View style={styles.centered}>
              <Text
                style={[
                  styles.emptyText,
                  { color: theme.colors.textSecondary },
                ]}>
                No gallery images available for this breed.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.galleryTopBar}>
                <Text
                  style={[
                    styles.galleryCounter,
                    { color: theme.colors.textSecondary },
                  ]}>
                  Photo {galleryIndex + 1} of {breed.images.length}
                </Text>
                <Pressable
                  onPress={() => setHdGalleryMode(prev => !prev)}
                  accessibilityRole="button"
                  style={[
                    styles.hdToggle,
                    {
                      backgroundColor: hdGalleryMode
                        ? theme.colors.accent
                        : theme.colors.surfaceMuted,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.hdToggleText,
                      {
                        color: hdGalleryMode
                          ? theme.colors.accentText
                          : theme.colors.textPrimary,
                      },
                    ]}>
                    {hdGalleryMode ? 'HD (Large)' : 'Standard (Medium)'}
                  </Text>
                </Pressable>
              </View>

              <FlatList
                data={breed.images}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item: BreedImage) => item.id}
                onMomentumScrollEnd={e => {
                  const nextIdx = Math.round(
                    e.nativeEvent.contentOffset.x / SCREEN_WIDTH,
                  );
                  setGalleryIndex(nextIdx);
                }}
                renderItem={({ item }) => {
                  const targetVariant: ImageVariant = hdGalleryMode
                    ? 'large'
                    : 'medium';
                  const targetUrl = hdGalleryMode ? item.large : item.medium;
                  return (
                    <ScrollView
                      style={{ width: SCREEN_WIDTH }}
                      contentContainerStyle={styles.slideScroll}>
                      <CachedImage
                        imageId={item.id}
                        remoteUrl={targetUrl}
                        variant={targetVariant}
                        breedName={breed.name}
                        theme={theme}
                        style={styles.galleryImage}
                        resizeMode="cover"
                      />

                      <View
                        style={[
                          styles.attributionCard,
                          {
                            backgroundColor: theme.colors.surface,
                            borderColor: theme.colors.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.cardTitle,
                            { color: theme.colors.textPrimary },
                          ]}>
                          Image Attribution
                        </Text>
                        <SpecRow
                          label="Author"
                          value={
                            item.attribution.author ??
                            STRINGS.attributionFallbackAuthor
                          }
                          theme={theme}
                        />
                        <SpecRow
                          label="License"
                          value={
                            item.attribution.license ??
                            STRINGS.attributionFallbackLicense
                          }
                          theme={theme}
                        />
                        <SpecRow
                          label="Source"
                          value={
                            item.attribution.source ??
                            STRINGS.attributionFallbackSource
                          }
                          theme={theme}
                        />
                        {item.attribution.sourceUrl ? (
                          <Pressable
                            onPress={() => {
                              if (item.attribution.sourceUrl) {
                                void Linking.openURL(item.attribution.sourceUrl);
                              }
                            }}
                            accessibilityRole="link"
                            style={styles.linkRow}>
                            <ExternalLink size={13} color={theme.colors.accent} />
                            <Text
                              style={[
                                styles.linkText,
                                { color: theme.colors.accent },
                              ]}>
                              View Original Source
                            </Text>
                          </Pressable>
                        ) : null}
                        {item.attribution.licenseUrl ? (
                          <Pressable
                            onPress={() => {
                              if (item.attribution.licenseUrl) {
                                void Linking.openURL(
                                  item.attribution.licenseUrl,
                                );
                              }
                            }}
                            accessibilityRole="link"
                            style={styles.linkRow}>
                            <ExternalLink size={13} color={theme.colors.accent} />
                            <Text
                              style={[
                                styles.linkText,
                                { color: theme.colors.accent },
                              ]}>
                              View License Terms
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </ScrollView>
                  );
                }}
              />
            </>
          )}
        </View>
      ) : null}
    </View>
  );
};

interface SpecRowProps {
  label: string;
  value: string;
  theme: ReturnType<typeof getTheme>;
}

const SpecRow: React.FC<SpecRowProps> = ({ label, value, theme }) => (
  <View
    style={[
      styles.specRow,
      { borderBottomColor: theme.colors.border },
    ]}>
    <Text style={[styles.specLabel, { color: theme.colors.textMuted }]}>
      {label}
    </Text>
    <Text style={[styles.specValue, { color: theme.colors.textPrimary }]}>
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  heroImage: {
    width: 84,
    height: 84,
    borderRadius: 16,
  },
  heroMeta: {
    flex: 1,
    gap: 4,
  },
  heroGroup: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  heroName: {
    fontSize: 20,
    fontWeight: '700',
  },
  heroBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tabsWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabsPillTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tabScroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  specLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  specValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 3,
  },
  linkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  temperamentChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  temperamentText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  traitsStack: {
    gap: 10,
  },
  galleryContainer: {
    flex: 1,
  },
  galleryTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  galleryCounter: {
    fontSize: 13,
    fontWeight: '600',
  },
  hdToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  hdToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  slideScroll: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  galleryImage: {
    width: SCREEN_WIDTH - 32,
    height: 300,
    borderRadius: 14,
  },
  attributionCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
});
