export interface AppTheme {
  isDark: boolean;
  colors: {
    background: string;
    surface: string;
    surfaceElevated: string;
    surfaceMuted: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentSoft: string;
    accentText: string;
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;
    error: string;
    errorSoft: string;
    badgeBg: string;
    overlay: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
    pill: number;
  };
}

const SHARED_METRICS = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },
  radius: {
    sm: 8,
    md: 14,
    lg: 18,
    pill: 999,
  },
};

export const LIGHT_THEME: AppTheme = {
  isDark: false,
  ...SHARED_METRICS,
  colors: {
    background: '#F3F5F9',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceMuted: '#E9EEF5',
    border: '#DFE5EE',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    accent: '#2563EB',
    accentSoft: '#E0EAFF',
    accentText: '#FFFFFF',
    success: '#059669',
    successSoft: '#D1FAE5',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
    error: '#DC2626',
    errorSoft: '#FEE2E2',
    badgeBg: '#E2E8F0',
    overlay: 'rgba(15, 23, 42, 0.5)',
  },
};

export const DARK_THEME: AppTheme = {
  isDark: true,
  ...SHARED_METRICS,
  colors: {
    background: '#0B1120',
    surface: '#151F32',
    surfaceElevated: '#1E293B',
    surfaceMuted: '#243147',
    border: '#2B3A52',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    accent: '#60A5FA',
    accentSoft: '#1E3A8A',
    accentText: '#0B1120',
    success: '#34D399',
    successSoft: '#064E3B',
    warning: '#FBBF24',
    warningSoft: '#78350F',
    error: '#F87171',
    errorSoft: '#7F1D1D',
    badgeBg: '#2B3A52',
    overlay: 'rgba(2, 6, 23, 0.72)',
  },
};

export function getTheme(isDark: boolean): AppTheme {
  return isDark ? DARK_THEME : LIGHT_THEME;
}
