import { AlertCircle, RotateCcw } from 'lucide-react-native';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppTheme, LIGHT_THEME } from '../config/theme';
import { STRINGS } from '../static/strings';

interface ErrorBoundaryProps {
  children: ReactNode;
  theme?: AppTheme;
  featureName?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected error',
    };
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Error captured by boundary state for resilient fallback rendering.
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const theme = this.props.theme ?? LIGHT_THEME;
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: theme.colors.background },
        ]}
        accessibilityRole="alert">
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}>
          <View style={styles.titleRow}>
            <AlertCircle size={22} color={theme.colors.error} />
            <Text
              style={[styles.title, { color: theme.colors.textPrimary }]}>
              {this.props.featureName
                ? `${this.props.featureName}: ${STRINGS.errorBoundaryTitle}`
                : STRINGS.errorBoundaryTitle}
            </Text>
          </View>
          <Text
            style={[styles.body, { color: theme.colors.textSecondary }]}>
            {STRINGS.errorBoundaryBody}
          </Text>
          {this.state.errorMessage ? (
            <Text
              style={[styles.detail, { color: theme.colors.textMuted }]}
              numberOfLines={3}>
              {this.state.errorMessage}
            </Text>
          ) : null}
          <Pressable
            onPress={this.handleReset}
            accessibilityRole="button"
            accessibilityLabel={STRINGS.errorBoundaryRetry}
            style={[
              styles.button,
              { backgroundColor: theme.colors.accent },
            ]}>
            <RotateCcw size={15} color={theme.colors.accentText} />
            <Text
              style={[
                styles.buttonText,
                { color: theme.colors.accentText },
              ]}>
              {STRINGS.errorBoundaryRetry}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  detail: {
    fontSize: 12,
    fontFamily: 'Courier',
  },
  button: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
