# Dog Breed Explorer (`Tripare AI – React Native`)

An offline-first, production-grade React Native (TypeScript strict mode) mobile application for exploring all **283 dog breeds** across **9 breed groups** from [Dog API v2](https://dogapi.dog/docs/api-v2).

---

## Quick Start

```bash
npm install
npm run ios:dev      # or: npm run android:dev (uses .env.dev)
# For production env:
npm run ios:prod     # or: npm run android:prod (uses .env.production)
```

### Verification Commands

```bash
npm test          # Jest unit + integration test suite (28 tests across 9 suites)
npm run typecheck # Strict TypeScript check (no any, strictNullChecks)
npm run lint     # ESLint (@react-native + @typescript-eslint/no-explicit-any)
```

---

## Architecture Overview

Dog Breed Explorer separates **durable local persistence (SQLite)**, **normalized in-memory Redux state + RTK Query synchronization**, **tiered disk image caching**, and **lightweight list row projections** so cold starts hydrate immediately from disk (`<3s` target) and scrolling through all 283 breeds stays smooth at `60fps`.

On first launch, an RTK Query pagination controller fetches all 9 breed groups (`GET /api/v2/groups`) and merges all 6 paginated pages of breeds (`GET /api/v2/breeds?page[number]=1..6&page[size]=48`) using bounded concurrency and exponential backoff with jitter. Every incoming JSON:API record is validated through strict `unknown` runtime type guards (`src/utils/typeGuards.ts`), normalized into SQLite tables (`groups`, `breeds`, `breed_images`, `image_cache`, `sync_meta`), and projected into lightweight `BreedSummary` entities for the virtualized list. Subsequent launches work 100% offline from SQLite and automatically sync in the background when connectivity returns (`@react-native-community/netinfo`) or when data exceeds `SYNC_STALE_AFTER_MS`.

```mermaid
flowchart LR
    API["Dog API v2<br/>/groups, 6x /breeds, /breeds/:id"]
    RTKQ["RTK Query + Exponential Backoff"]
    GUARD["Strict unknown Type Guards"]
    SQLITE[("SQLite (op-sqlite)<br/>Atomic Transactions")]
    REDUX["Redux Toolkit<br/>(EntityAdapter + Filters)"]
    CACHE["Bounded Disk Image Cache<br/>(thumb -> medium -> large, 50 MiB LRU)"]
    UI["FlashList BreedList &<br/>Tabbed BreedDetail"]

    API --> RTKQ --> GUARD --> SQLITE
    SQLITE -->|Cold Hydration| REDUX
    GUARD --> REDUX
    REDUX --> UI
    UI <--> CACHE
    CACHE <--> SQLITE
```

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the complete SQLite schema, pagination state machine, and module layout.

---

## Key Technical Decisions

- **State Management — Redux Toolkit + RTK Query (`src/redux/`, `src/api/dogApi.ts`)**:
  - `createEntityAdapter` stores normalized `BreedSummary` entities (`ids[]` + `entities` map) separately from full `BreedDetail` records and `BreedFilters`.
  - RTK Query orchestrates 6-page merging, exponential backoff retries, partial-failure tolerance (preserving cached breeds from failed pages), and background `GET /api/v2/breeds/:id` detail enrichment.
- **Database — SQLite via `@op-engineering/op-sqlite` (`src/service/database.ts`)**:
  - Relational tables (`groups`, `breeds`, `breed_images`, `image_cache`, `sync_meta`) allow atomic batch transactions and fast startup hydration of lightweight `BreedSummary` rows without loading multi-paragraph descriptions or 9–10 gallery image arrays into list memory.
- **Offline Sync & Image Caching (`src/service/networkSync.ts`, `src/service/imageCache.ts`, `specs/NativeImageCache.ts`)**:
  - List cells cache and render **only `thumb`** images (`~10–25 KB`), while `BreedDetailScreen` upgrades on demand to **`medium`** (or optional HD **`large`**) with instant cached thumbnail fallback and visible **author / license / source** attribution.
  - Native `DogImageCache` bridges (`ios/RNAPPAssignment/DogImageCache.m` and `android/app/src/main/java/com/rnappassignment/DogImageCacheModule.kt`) paired with SQLite LRU accounting strictly enforce `IMAGE_CACHE_MAX_BYTES` (`50 MiB` default).
- **Payload Richness Trade-Off**:
  - Explicitly documented in [docs/DECISIONS.md](./docs/DECISIONS.md): passing `breedId` primitives to `React.memo(BreedRow)` and separating `BreedSummary` from `BreedDetail` eliminates heavy prop diffing and memory bloat across 283 rich records.

---

## Performance Report

### Measured Production JS Bundle Size (`npx react-native bundle --dev false`)

| Platform | Bundle Size |
| :--- | :--- |
| iOS (`index.js`) | **4,854,962 bytes** (~4.63 MiB) |
| Android (`index.js`) | **4,860,129 bytes** (~4.63 MiB) |

See [docs/PERFORMANCE.md](./docs/PERFORMANCE.md) for bundle breakdown, FlashList v2 recycling notes, and memory/cache budgeting.

### FPS During Interaction (Perf Monitor)
- **Measured UI FPS**: **`60.0 fps` (`0` stutters `4+`)** while scrolling the grouped FlashList.

| Perf Monitor (`UI: 60.0 fps, 0 stutters`) |
| :---: |
| <img src="./docs/screenshots/fps-monitor.jpg" alt="Perf Monitor 60 FPS" width="240" /> |

> **Remaining Profiler Captures**: Attach `profiler-283-scroll.png` (React DevTools Profiler) and `memory-usage.png` (Xcode Instruments / Android Studio Memory Profiler) under `docs/screenshots/`.

---

## Screenshots

### Breed Explorer & Offline Resilience

| Breed List (Light Mode) | Breed List (Dark Mode) | Offline Mode Banner |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/breed-list-light.jpg" alt="Breed List Light Mode" width="240" /> | <img src="./docs/screenshots/breed-list-dark.jpg" alt="Breed List Dark Mode" width="240" /> | <img src="./docs/screenshots/offline-banner.jpg" alt="Offline Banner" width="240" /> |

### Multi-Filter Discovery

| Filter Modal | Active Multi-Group Filters |
| :---: | :---: |
| <img src="./docs/screenshots/filter-breeds-modal.jpg" alt="Filter Breeds Modal" width="240" /> | <img src="./docs/screenshots/filters-applied.jpg" alt="Filters Applied" width="240" /> |

### Breed Details (`Overview | Traits | Gallery`)

| Overview Tab | Traits Tab (11 Visual Scales) | Gallery Tab (With Attribution) |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/detail-overview.jpg" alt="Detail Overview Tab" width="240" /> | <img src="./docs/screenshots/detail-traits.jpg" alt="Detail Traits Tab" width="240" /> | <img src="./docs/screenshots/detail-gallery.jpg" alt="Detail Gallery Tab" width="240" /> |

---

## Project Structure

```text
├── docs/
│   ├── screenshots/             # App UI screenshots
│   ├── ARCHITECTURE.md
│   ├── DECISIONS.md
│   └── PERFORMANCE.md
├── patches/                     # Persistent SwiftPM manifest patch for NetInfo
├── specs/
│   └── NativeImageCache.ts      # Native disk image cache bridge interface
├── src/
│   ├── __tests__/               # 9 Jest test suites (28 tests)
│   ├── api/                     # RTK Query slice + 6-page merger + retry
│   ├── app/                     # Root provider, SQLite hydration, sync coordinator
│   ├── assets/                  # Monogram & badge helpers
│   ├── components/              # FlashList row, sticky header, MultiSelectDropdown, ErrorBoundary
│   ├── config/                  # Typed .env wrapper, light/dark themes, constants
│   ├── navigation/              # Type-safe React Navigation stack (List, Filters, Detail)
│   ├── redux/                   # Store, breedsSlice, filtersSlice
│   ├── screens/                 # BreedListScreen, BreedFiltersScreen, BreedDetailScreen
│   ├── service/                 # SQLite repository, LRU image cache, NetInfo listener
│   ├── static/                  # Filter definitions & UI copy
│   ├── types/                   # API DTOs, domain models, navigation types
│   └── utils/                   # Strict unknown type guards, transformers, filtering, backoff
├── .env.dev
├── .env.production
└── package.json
```
