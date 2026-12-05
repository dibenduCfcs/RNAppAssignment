export const STRINGS = {
  appTitle: 'Dog Breed Explorer',
  searchPlaceholder: 'Search 283 breeds or aliases...',
  filtersButton: 'Filters',
  clearFilters: 'Reset All',
  applyFilters: 'Apply Filters',
  offlineLabel: 'Offline mode — showing cached breeds',
  partialSyncLabel: 'Partial sync — some pages could not be refreshed',
  syncingLabel: 'Syncing breeds from Dog API...',
  neverSyncedLabel: 'Not synced yet',
  retry: 'Retry',
  emptyTitle: 'No matching breeds',
  emptySubtitle: 'Try clearing one or more filters or broadening your search.',
  initialSyncTitle: 'Unable to load dog breeds',
  initialSyncSubtitle:
    'Connect to the internet once to download all 283 breeds for offline browsing.',
  tabs: {
    overview: 'Overview',
    traits: 'Traits',
    gallery: 'Gallery',
  },
  attributionFallbackAuthor: 'Unknown contributor',
  attributionFallbackLicense: 'License unspecified',
  attributionFallbackSource: 'External source',
  errorBoundaryTitle: 'Something went wrong',
  errorBoundaryBody:
    'An unexpected rendering error occurred. Your cached breed data is safe.',
  errorBoundaryRetry: 'Try Again',
} as const;
