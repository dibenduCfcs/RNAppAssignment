import { PawPrint } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Image,
  ImageResizeMode,
  ImageStyle,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { getBreedMonogram } from '../assets';
import { AppTheme } from '../config/theme';
import { imageCacheService } from '../service/imageCache';
import { ImageVariant } from '../types/breed';

interface CachedImageProps {
  imageId: string | null;
  remoteUrl: string | null;
  variant: ImageVariant;
  breedName: string;
  theme: AppTheme;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
}

export const CachedImage: React.FC<CachedImageProps> = React.memo(
  ({
    imageId,
    remoteUrl,
    variant,
    breedName,
    theme,
    style,
    containerStyle,
    resizeMode = 'cover',
  }) => {
    const targetKey = imageId ? `${imageId}_${variant}` : '';
    const syncHit = imageCacheService.peekCachedUri(imageId, variant);
    const [resolvedState, setResolvedState] = useState<{
      key: string;
      uri: string | null;
    }>({
      key: targetKey,
      uri: syncHit,
    });
    const [failedKey, setFailedKey] = useState<string | null>(null);

    useEffect(() => {
      let cancelled = false;

      if (!imageId || !remoteUrl) {
        setResolvedState({ key: targetKey, uri: null });
        return;
      }

      const immediate = imageCacheService.peekCachedUri(imageId, variant);
      if (immediate) {
        setResolvedState({ key: targetKey, uri: immediate });
        if (variant === 'thumb') {
          return;
        }
      }

      // Short debounce avoids flooding SQLite/native image fetches during fast flings
      const timer = setTimeout(() => {
        const load = async () => {
          const fastPreview = await imageCacheService.getBestCachedUri(
            imageId,
            variant,
          );
          if (!cancelled && fastPreview) {
            setResolvedState({ key: targetKey, uri: fastPreview });
          }

          const target = await imageCacheService.resolveImageUri(
            imageId,
            variant,
            remoteUrl,
          );
          if (!cancelled) {
            setResolvedState({ key: targetKey, uri: target });
          }
        };

        void load();
      }, 45);

      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }, [imageId, remoteUrl, targetKey, variant]);

    const resolvedUri =
      resolvedState.key === targetKey ? resolvedState.uri : null;
    const loadFailed = failedKey === targetKey;
    const displayUri = syncHit ?? resolvedUri;

    if (!displayUri || loadFailed) {
      return (
        <View
          style={[
            styles.placeholder,
            {
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
            },
            containerStyle,
            style as StyleProp<ViewStyle>,
          ]}
          accessibilityLabel={`${breedName} placeholder image`}>
          <PawPrint size={18} color={theme.colors.textMuted} />
          <Text
            style={[
              styles.monogram,
              { color: theme.colors.textSecondary },
            ]}>
            {getBreedMonogram(breedName)}
          </Text>
        </View>
      );
    }

    return (
      <Image
        source={{ uri: displayUri }}
        style={[styles.image, style]}
        resizeMode={resizeMode}
        onError={() => setFailedKey(targetKey)}
        accessibilityLabel={`${breedName} photo`}
      />
    );
  },
);

const styles = StyleSheet.create({
  image: {
    backgroundColor: 'transparent',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  monogram: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
