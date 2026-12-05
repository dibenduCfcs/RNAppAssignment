module.exports = {
  preset: '@react-native/jest-preset',
  watchman: false,
  testMatch: ['<rootDir>/src/__tests__/**/*.test.(ts|tsx)'],
  setupFiles: ['<rootDir>/src/__tests__/jestSetup.ts'],
  moduleNameMapper: {
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|@reduxjs/toolkit|immer|react-redux|@shopify/flash-list|@op-engineering/op-sqlite|@react-native-community/netinfo|react-native-screens|react-native-safe-area-context|@gorhom/bottom-sheet|react-native-reanimated|react-native-worklets|react-native-gesture-handler|lucide-react-native|react-native-svg)/)',
  ],
};
