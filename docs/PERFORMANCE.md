# Performance Analysis & Bundle Breakdown (`PERFORMANCE.md`)

## 1. Production JS Bundle Analysis (Measured)

Generated via Metro (`npx react-native bundle --dev false`):

| Platform | Entry File | Production JS Bundle Size |
| :--- | :--- | :--- |
| iOS | `index.js` | **4,854,962 bytes** (~4.63 MiB) |
| Android | `index.js` | **4,860,129 bytes** (~4.63 MiB) |

### Top Bundle Breakdown (Measured via iOS Production Source Map, 3,783 Modules)

| Package / Layer | Modules | Raw JS Size (Minified) | Share |
| :--- | :---: | :---: | :---: |
| `lucide-react-native` (barrel icons) | 2,196 | ~1,835.4 KiB | 38.7% |
| `react-native` | 458 | ~738.6 KiB | 15.6% |
| `react-native-reanimated` | 269 | ~700.8 KiB | 14.8% |
| `react-native-gesture-handler` | 153 | ~208.8 KiB | 4.4% |
| `react-native-svg` | 112 | ~148.7 KiB | 3.1% |
| `@gorhom/bottom-sheet` | 94 | ~146.8 KiB | 3.1% |
| `react-native-worklets` | 54 | ~128.5 KiB | 2.7% |
| `@reduxjs/toolkit` | 5 | ~117.7 KiB | 2.5% |
| `src/` & `specs/` (app code) | 32 | ~110.1 KiB | 2.3% |
| `@react-navigation/core` | 75 | ~98.6 KiB | 2.1% |
| `@shopify/flash-list` | 52 | ~85.2 KiB | 1.8% |
| `@react-native/virtualized-lists` | 15 | ~57.1 KiB | 1.2% |
| `react-native-screens` | 53 | ~54.9 KiB | 1.2% |

> **Bundle Optimization Note**: App source code (`src/` + `specs/`) is only **~110.1 KiB (2.3%)** of the minified JS bundle. Because Metro does not tree-shake CommonJS barrel exports from `lucide-react-native`, importing icons via the root package accounts for ~1.79 MiB (38.7%); switching to individual icon path imports (`lucide-react-native/dist/cjs/icons/...`) or enabling experimental Metro tree shaking reduces total bundle size below ~3.0 MiB without feature changes.

### Bundle Composition & Size Discipline
- **Targeted UI Dependencies**: Uses Lucide SVG icons (`lucide-react-native` + `react-native-svg`) rather than custom multi-weight font assets, alongside `@gorhom/bottom-sheet` + `react-native-reanimated` + `react-native-gesture-handler` for modal/sheet interactions.
- **Core App Stack**: `@reduxjs/toolkit`, `react-redux`, `@react-navigation/native-stack`, `@shopify/flash-list`, `@op-engineering/op-sqlite`, `@react-native-community/netinfo`, `react-native-safe-area-context`, and `react-native-screens`.
- **Native Hermes Bytecode**: React Native `0.88.1` compiles the JS bundle into Hermes bytecode in release builds, keeping cold JS parse time minimal (`<3s` target to interactive with SQLite hydration).

## 2. Virtualized List Optimization (283 Rich Records at 60fps)

Each Dog API v2 breed record contains nested `traits`, `origin`, `coat`, `sources`, and up to 10 `images` objects. Passing raw DTOs into list rows creates avoidable memory retention and prop-diff overhead.

### Applied Mitigations
1. **Projection Split (`BreedSummary` vs. `BreedDetail`)**:
   - `loadCachedAppState()` queries only summary columns from SQLite on launch.
   - `BreedRow` selects its `BreedSummary` directly by primitive `breedId` prop inside `React.memo(BreedRow)`, isolating re-renders to individual updated entities.
2. **Typed Cell Recycling (`@shopify/flash-list`)**:
   - Grouped data is flattened into `BreedListItem[]` (`'header' | 'breed'`), with `getItemType={item => item.type}` separating sticky group header pools from fixed-height (`96px`) breed row pools.
3. **Debounced Search (`220ms`) & Memoized Selectors**:
   - `filterBreedSummaries` and `buildGroupedListItems` run inside `useMemo` only when `allBreeds` or debounced `filters` change.

## 3. Memory & Disk Cache Budget (`<150 MB` Target)

- **Tiered Image Resolution**:
  - List view strictly requests **`thumb`** (`~10–25 KB` per image) via `DogImageCache`.
  - Detail view renders any cached `thumb` immediately and upgrades on demand to **`medium`** (`~60–150 KB`) or optional **HD (`large`)**.
  - Gallery pre-warms only `galleryIndex + 1` at `medium` resolution.
- **Bounded Disk Cache**:
  - `IMAGE_CACHE_MAX_BYTES` defaults to **`52,428,800` bytes (50 MiB)** in `.env.dev` and `.env.production`.
  - `BoundedImageCacheService.enforceSizeBudget()` queries `image_cache` ordered by `last_accessed_at ASC` and evicts oldest files + SQLite rows atomically whenever total cached bytes exceed the cap.

## 4. Measured FPS & Profiling Verification

### Perf Monitor Capture
- **Observed Scroll Performance**: **`UI: 60.0 fps`** (`0` stutters `4+` frames) on Android emulator during FlashList interaction.

<img src="./screenshots/fps-monitor.jpg" alt="Perf Monitor 60 FPS" width="240" />

### Profiling Commands

To capture additional React DevTools Profiler traces (`profiler-283-scroll.png`) and Xcode Instruments / Android Studio memory snapshots (`memory-usage.png`):

```bash
# 1. Verify production bundle sizes
npx react-native bundle --platform ios --dev false --entry-file index.js --bundle-output /tmp/ios.jsbundle
npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output /tmp/android.jsbundle

# 2. Run iOS / Android builds and open Perf Monitor (Cmd+D / Cmd+M -> Show Perf Monitor)
npm run ios
npm run android
```
