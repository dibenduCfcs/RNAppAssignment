import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavLightTheme,
  NavigationContainer,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, useColorScheme } from 'react-native';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { getTheme } from '../config/theme';
import { BreedDetailScreen } from '../screens/BreedDetailScreen';
import { BreedFiltersScreen } from '../screens/BreedFiltersScreen';
import { BreedListScreen } from '../screens/BreedListScreen';
import { STRINGS } from '../static/strings';
import { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

interface HeaderBackButtonProps {
  color?: string;
  onPress: () => void;
}

const HeaderBackButton: React.FC<HeaderBackButtonProps> = ({
  color,
  onPress,
}) => (
  <Pressable
    onPress={onPress}
    hitSlop={10}
    accessibilityRole="button"
    accessibilityLabel="Go back"
    style={styles.backBtn}>
    <ChevronLeft size={24} color={color ?? '#0F172A'} />
  </Pressable>
);

const renderHeaderLeft =
  (goBack: () => void, fallbackColor: string) =>
  ({ canGoBack, tintColor }: { canGoBack?: boolean; tintColor?: string }) =>
    canGoBack ? (
      <HeaderBackButton
        color={tintColor ?? fallbackColor}
        onPress={goBack}
      />
    ) : null;

const BreedListWithBoundary: React.FC<
  NativeStackScreenProps<RootStackParamList, 'BreedList'>
> = props => {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);
  return (
    <ErrorBoundary theme={theme} featureName="Breed Explorer">
      <BreedListScreen {...props} />
    </ErrorBoundary>
  );
};

const BreedFiltersWithBoundary: React.FC<
  NativeStackScreenProps<RootStackParamList, 'BreedFilters'>
> = props => {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);
  return (
    <ErrorBoundary theme={theme} featureName="Breed Filters">
      <BreedFiltersScreen {...props} />
    </ErrorBoundary>
  );
};

const BreedDetailWithBoundary: React.FC<
  NativeStackScreenProps<RootStackParamList, 'BreedDetail'>
> = props => {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);
  return (
    <ErrorBoundary theme={theme} featureName="Breed Details">
      <BreedDetailScreen {...props} />
    </ErrorBoundary>
  );
};

export const RootNavigator: React.FC = () => {
  const isDark = useColorScheme() === 'dark';
  const theme = useMemo(() => getTheme(isDark), [isDark]);

  const navigationTheme = useMemo(
    () => ({
      ...(isDark ? NavDarkTheme : NavLightTheme),
      colors: {
        ...(isDark ? NavDarkTheme.colors : NavLightTheme.colors),
        primary: theme.colors.accent,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.textPrimary,
        border: theme.colors.border,
        notification: theme.colors.accent,
      },
    }),
    [isDark, theme],
  );

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="BreedList"
        screenOptions={({ navigation }) => ({
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.textPrimary,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: theme.colors.background },
          headerBackVisible: false,
          headerLeft: renderHeaderLeft(
            () => navigation.goBack(),
            theme.colors.textPrimary,
          ),
        })}>
        <Stack.Screen
          name="BreedList"
          component={BreedListWithBoundary}
          options={{ title: STRINGS.appTitle }}
        />
        <Stack.Screen
          name="BreedFilters"
          component={BreedFiltersWithBoundary}
          options={{
            title: 'Filter Breeds',
            presentation: 'transparentModal',
            animation: 'fade',
            contentStyle: {
              backgroundColor: isDark
                ? 'rgba(11, 17, 32, 0.94)'
                : 'rgba(245, 245, 245, 0.96)',
            },
          }}
        />
        <Stack.Screen
          name="BreedDetail"
          component={BreedDetailWithBoundary}
          options={({ route }) => ({
            title: route.params.breedName,
          })}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  backBtn: {
    paddingRight: 10,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
