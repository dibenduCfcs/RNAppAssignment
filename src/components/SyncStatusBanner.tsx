import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppTheme } from '../config/theme';
import { STRINGS } from '../static/strings';
import { SyncMetadata } from '../types/breed';
import { formatRelativeTime } from '../utils/breedTransformers';

interface SyncStatusBannerProps {
  syncMeta: SyncMetadata;
  isOnline: boolean;
  totalVisibleCount: number;
  totalCachedCount: number;
  theme: AppTheme;
  onRetry: () => void;
}

export const SyncStatusBanner: React.FC<SyncStatusBannerProps> = ({
  syncMeta,
  isOnline,
  totalVisibleCount,
  totalCachedCount,
  theme,
  onRetry,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const isSyncing = syncMeta.status === 'syncing' || syncMeta.isLoadingMore;
  const progressPercent =
    isSyncing && syncMeta.totalPages > 0
      ? Math.min(
          100,
          Math.max(
            8,
            Math.round(
              ((syncMeta.isLoadingMore
                ? syncMeta.pagesFetched + 1
                : syncMeta.pagesFetched) /
                syncMeta.totalPages) *
                100,
            ),
          ),
        )
      : 0;

  const freshnessText = isSyncing
    ? syncMeta.totalPages > 0
      ? `Loading page ${syncMeta.isLoadingMore ? Math.min(syncMeta.totalPages, syncMeta.pagesFetched + 1) : syncMeta.pagesFetched}/${syncMeta.totalPages}...`
      : STRINGS.syncingLabel
    : formatRelativeTime(syncMeta.lastSyncedAt, nowMs);

  const showOfflineBanner = !isOnline;
  const showErrorBanner =
    syncMeta.status === 'error' || syncMeta.status === 'partial';

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.freshnessRow,
          {
            backgroundColor: isSyncing
              ? theme.colors.accentSoft
              : theme.colors.surface,
            borderBottomColor: theme.colors.border,
          },
        ]}>
        <View style={styles.freshnessLeft}>
          {isSyncing ? (
            <ActivityIndicator
              size="small"
              color={theme.colors.accent}
              style={styles.spinner}
            />
          ) : (
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: !isOnline
                    ? theme.colors.warning
                    : syncMeta.status === 'error'
                      ? theme.colors.error
                      : theme.colors.success,
                },
              ]}
            />
          )}
          <Text
            style={[
              styles.freshnessText,
              isSyncing ? styles.freshnessTextSyncing : null,
              {
                color: isSyncing
                  ? theme.colors.accent
                  : theme.colors.textSecondary,
              },
            ]}
            numberOfLines={1}>
            {freshnessText}
          </Text>
        </View>

        <View style={styles.freshnessRight}>
          <Text style={[styles.countText, { color: theme.colors.textMuted }]}>
            {totalVisibleCount < totalCachedCount
              ? `${totalVisibleCount} / ${totalCachedCount} breeds`
              : syncMeta.hasMore && syncMeta.totalRecords > totalCachedCount
                ? `${totalCachedCount} / ${syncMeta.totalRecords} breeds (P${syncMeta.pagesFetched}/${syncMeta.totalPages})`
                : `${totalVisibleCount} breeds`}
          </Text>
          {!isSyncing && isOnline ? (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel="Refresh breeds"
              style={[
                styles.refreshIconBtn,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                },
              ]}>
              <RefreshCw size={14} color={theme.colors.accent} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {isSyncing ? (
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: theme.colors.surfaceMuted },
          ]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progressPercent }}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progressPercent}%`,
                backgroundColor: theme.colors.accent,
              },
            ]}
          />
        </View>
      ) : null}

      {showOfflineBanner ? (
        <View
          style={[
            styles.alertBanner,
            {
              backgroundColor: theme.colors.warningSoft,
              borderBottomColor: theme.colors.border,
            },
          ]}
          accessibilityRole="alert">
          <WifiOff size={15} color={theme.colors.warning} />
          <Text style={[styles.alertText, { color: theme.colors.warning }]}>
            {STRINGS.offlineLabel}
          </Text>
        </View>
      ) : null}

      {showErrorBanner ? (
        <View
          style={[
            styles.alertBanner,
            {
              backgroundColor:
                syncMeta.status === 'partial'
                  ? theme.colors.warningSoft
                  : theme.colors.errorSoft,
              borderBottomColor: theme.colors.border,
            },
          ]}
          accessibilityRole="alert">
          <AlertTriangle
            size={15}
            color={
              syncMeta.status === 'partial'
                ? theme.colors.warning
                : theme.colors.error
            }
          />
          <Text
            style={[
              styles.alertText,
              {
                color:
                  syncMeta.status === 'partial'
                    ? theme.colors.warning
                    : theme.colors.error,
              },
            ]}
            numberOfLines={2}>
            {syncMeta.errorMessage ??
              (syncMeta.status === 'partial'
                ? STRINGS.partialSyncLabel
                : 'Sync failed — showing cached breeds')}
          </Text>
          {isOnline ? (
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel={STRINGS.retry}
              style={[
                styles.retryBtn,
                {
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                },
              ]}>
              <Text
                style={[styles.retryText, { color: theme.colors.textPrimary }]}>
                {STRINGS.retry}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  freshnessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  freshnessLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  freshnessRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  spinner: {
    marginRight: 8,
  },
  freshnessText: {
    fontSize: 12,
    fontWeight: '500',
  },
  freshnessTextSyncing: {
    fontWeight: '700',
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
  },
  refreshIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshIconText: {
    fontSize: 14,
    fontWeight: '700',
  },
  progressTrack: {
    height: 3,
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  alertText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
