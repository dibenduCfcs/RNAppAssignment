# Technical Decisions & Rationale (`DECISIONS.md`)

## 1. State Management: Redux Toolkit + RTK Query

- **Choice**: `@reduxjs/toolkit` (`createEntityAdapter`, `createSlice`) + RTK Query (`createApi` with custom retry `baseQuery`) + `react-redux`.
- **Rationale**:
  - `createEntityAdapter` gives us an O(1) normalized cache (`ids[]` + `entities` map) for both `BreedSummary` rows and `BreedDetail` records, preventing duplicate records when merging 6 paginated pages or enriching a single breed via `GET /api/v2/breeds/:id`.
  - RTK Query centralizes request deduplication, caching lifetimes, loading/error flags, and single-breed invalidation (`providesTags` / `invalidatesTags`).
  - Selector memoization (`createSelector`) lets the list screen recompute filtered + grouped FlashList items only when `filters` or `breedSummaries` actually change, avoiding unnecessary row re-renders.

## 2. Local Persistence: SQLite (`@op-engineering/op-sqlite`)

- **Choice**: `@op-engineering/op-sqlite` over `AsyncStorage` or `WatermelonDB`.
- **Rationale**:
  - **Versus `AsyncStorage`**: Serializing/deserializing a multi-megabyte JSON blob containing 283 breeds × nested traits × up to 10 images × sources on the JS thread blocks cold startup and risks hitting Android CursorWindow limits. SQLite lets us execute a lightweight projection query for list summaries on startup (`<50ms` typical) and load full detail/image rows lazily per breed.
  - **Versus `WatermelonDB`**: WatermelonDB requires decorator/model boilerplate and a heavier JSI adapter setup, whereas `@op-engineering/op-sqlite` ships direct C++/JSI bindings, React Native New Architecture / SwiftPM (`Package.swift`) support out of the box, and simple SQL transactions.
  - **Transactional Integrity**: Updating all 283 breeds and 9 groups runs inside a single `BEGIN ... COMMIT` transaction so partial sync crashes never leave corrupt or half-written tables.

## 3. Virtualized List Performance: Payload Richness vs. Row Count

> **Key Trade-Off (Explicit Callout)**:
> With 283 breeds, raw row count is modest compared to 10,000-row feeds. The real performance bottleneck is **payload richness per row**: each Dog API v2 breed object carries a multi-paragraph description, 11 numeric traits, temperament arrays, origin metadata (`era`, `region`, `country`), coat details, recognizing kennel clubs, source links, and up to 10 image objects (each with `url`, `thumb`, `medium`, `large`, and `attribution`).

- **Why naive rendering drops frames**:
  1. Passing full `BreedDetail` objects as props to list items triggers expensive prop equality checks, extra memory retention across mounted cells, and GC pressure during fast flings.
  2. Rendering full-resolution images (`url` / `large`) inside 64×64 list thumbnails decodes multi-megabyte bitmaps per cell, blowing through the `<150 MB` memory budget and stalling the UI thread.
- **Our Solution**:
  1. **Summary Projection (`BreedSummary`)**: List items receive only `{ id, name, otherNames, groupId, groupName, sizeBand, coatLength, coatType, hypoallergenic, primaryThumbUrl, primaryImageId, temperamentPreview, traits, updatedAt }`. Heavy fields (`description`, `origin`, `recognizedBy`, `sources`, full `images[]`, physical ranges) stay out of list row props and are read only on `BreedDetailScreen`.
  2. **FlashList (`@shopify/flash-list`) with `getItemType`**: We flatten the 9 breed groups and matching breeds into a single typed array (`{ type: 'header', group } | { type: 'breed', breedId }`), using `getItemType` so FlashList recycles headers and breed rows in separate native pools, passing only `breedId` (a primitive string) into `React.memo(BreedRow)` so rows only re-render when their own slice entity updates.
  3. **`thumb`-Only List Images**: List cells strictly request the `thumb` variant via our disk cache (`CachedImage`).
  4. **Intelligent Pagination / Windowing (`pageSize = 48`, `onEndReachedThreshold = 0.1`)**: Rather than blocking startup or flooding the JS bridge with all 283 rich records at once, `BreedListScreen` hydrates/fetches Page 1 (`48` records) immediately and appends Pages `2..6` via `FlashList` `onEndReached` (`onEndReachedThreshold={0.1}`) with a visible bottom `ActivityIndicator` loader, while `fetchAndMergeAllBreeds` also supports bounded 2-page concurrent window streaming with UI-loop yielding.

## 4. Messy Source Data Normalization (Verified Against Live Dog API v2)

Auditing all 283 live records from `https://dogapi.dog/api/v2/breeds` revealed three important schema quirks:
1. **`wire` Coat Filter**: The API stores `'short' | 'medium' | 'long' | 'hairless'` in `coat.length`, while `'wire'` (along with `'double'`, `'smooth'`, `'curly'`, `'corded'`) appears in `coat.type`. Our coat filter therefore matches `coat.length === selected || coat.type === selected` so filtering by **Wire** surfaces wire-coated breeds accurately.
2. **Mixed Trait Scales**: 10 of the 11 numeric traits (`energy`, `barking`, `drooling`, `grooming`, `shedding`, `trainability`, `good_with_dogs`, `apartment_friendly`, `good_with_children`, `good_with_strangers`) use a `1–5` scale, whereas `exercise_minutes` ranges from `20` to `120` minutes/day. Our `TraitScaleBar` renders `1–5` traits on a 5-segment visual scale and normalizes `exercise_minutes` against `120 min` with an explicit `"min/day"` unit label.
3. **Missing / Nullable Fields & Size Bands**: Some records have null attribution subfields (`license_url: null`) or `other_names: []`. Every incoming API payload passes through strict `unknown` type guards (`src/utils/typeGuards.ts`) with zero `any`. Size bands (`small`, `medium`, `large`, `giant`) are deterministically derived from average male/female adult weight (with height fallback if weight is absent):
   - `small`: `< 10 kg`
   - `medium`: `10 – 24.9 kg`
   - `large`: `25 – 44.9 kg`
   - `giant`: `>= 45 kg`

## 5. Image Caching Strategy & Size Limits

- **Choice**: Custom cross-platform `DogImageCache` native module (`specs/NativeImageCache.ts` + iOS `DogImageCache.mm` + Android `DogImageCacheModule.kt`) paired with a SQLite LRU index (`image_cache` table).
- **Rationale**:
  - React Native 0.88.1 uses Swift Package Manager (`ReactNativeSPM`) by default for iOS autolinking. Third-party image wrappers requiring CocoaPods-only `SDWebImage` subspecs fail SPM builds out of the box.
  - Managing downloads into the OS `Caches/dog_image_cache` directory and tracking exact file sizes + `last_accessed_at` in SQLite gives us **deterministic, verifiable enforcement** of `IMAGE_CACHE_MAX_BYTES` (default 50 MiB), instant offline `file://` URI resolution, and clean `thumb` → `medium` → `large` variant upgrades without inflating app memory.

## 6. Offline Sync & Error Resilience

- **Offline-First Startup**: App renders immediately from SQLite on launch. Background sync runs only if cached data is missing, stale (`> SYNC_STALE_AFTER_MS`), or triggered by pull-to-refresh / network reconnection (`@react-native-community/netinfo`).
- **Error Boundaries**: Root `ErrorBoundary` + screen-level `ErrorBoundary` wrappers around `BreedListScreen` and `BreedDetailScreen` catch unexpected render errors and offer a one-tap recovery reset.
