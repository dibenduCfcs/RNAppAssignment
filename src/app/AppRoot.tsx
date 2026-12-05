import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import React, { useEffect, useRef } from 'react';
import { StatusBar, StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { useSyncAllBreedsMutation } from '../api/dogApi';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { APP_CONFIG } from '../config/env';
import { getTheme } from '../config/theme';
import { RootNavigator } from '../navigation/RootNavigator';
import {
  hydrateFromCache,
  markHydrated,
  setOnlineStatus,
} from '../redux/breedsSlice';
import { store, useAppDispatch, useAppSelector } from '../redux/store';
import { initializeDatabase, loadCachedAppState } from '../service/database';
import {
  subscribeToAppForeground,
  subscribeToConnectivity,
} from '../service/networkSync';

const AppCoordinator: React.FC = () => {
  const isDark = useColorScheme() === 'dark';
  const theme = getTheme(isDark);
  const dispatch = useAppDispatch();

  const hydrated = useAppSelector(state => state.breeds.hydrated);
  const isOnline = useAppSelector(state => state.breeds.isOnline);
  const syncMeta = useAppSelector(state => state.breeds.syncMeta);
  const cachedCount = useAppSelector(state => state.breeds.summaries.ids.length);

  const [triggerSync] = useSyncAllBreedsMutation();
  const isSyncingRef = useRef(false);
  isSyncingRef.current = syncMeta.status === 'syncing';

  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      try {
        await initializeDatabase();
        const cached = await loadCachedAppState();
        if (active) {
          dispatch(hydrateFromCache(cached));
        }
      } catch {
        if (active) {
          dispatch(markHydrated());
        }
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, [dispatch]);

  const shouldSync = (): boolean => {
    if (isSyncingRef.current) {
      return false;
    }
    if (cachedCount === 0) {
      return true;
    }
    if (syncMeta.status === 'partial' || syncMeta.status === 'error') {
      return true;
    }
    if (!syncMeta.lastSyncedAt) {
      return true;
    }
    return Date.now() - syncMeta.lastSyncedAt > APP_CONFIG.syncStaleAfterMs;
  };

  useEffect(() => {
    if (hydrated && isOnline && shouldSync()) {
      void triggerSync();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    const unsubscribeNet = subscribeToConnectivity((online, becameOnline) => {
      dispatch(setOnlineStatus(online));
      if (becameOnline && hydrated && shouldSync()) {
        void triggerSync();
      }
    });

    const unsubscribeApp = subscribeToAppForeground(() => {
      if (hydrated && isOnline && shouldSync()) {
        void triggerSync();
      }
    });

    return () => {
      unsubscribeNet();
      unsubscribeApp();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, hydrated, isOnline, cachedCount, syncMeta.lastSyncedAt, syncMeta.status]);

  return (
    <ErrorBoundary theme={theme} featureName="Application Root">
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <RootNavigator />
    </ErrorBoundary>
  );
};

export const AppRoot: React.FC = () => (
  <GestureHandlerRootView style={styles.root}>
    <Provider store={store}>
      <SafeAreaProvider>
        <BottomSheetModalProvider>
          <AppCoordinator />
        </BottomSheetModalProvider>
      </SafeAreaProvider>
    </Provider>
  </GestureHandlerRootView>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
