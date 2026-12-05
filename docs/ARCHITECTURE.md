# System Architecture

## 1. High-Level Overview

Dog Breed Explorer is an offline-first React Native (TypeScript, strict mode) application designed to browse, search, filter, and inspect all **283 dog breeds** and **9 breed groups** from [Dog API v2](https://dogapi.dog/api/v2) under unreliable network conditions and heterogeneous source payloads.

The system separates **durable local storage (SQLite)**, **in-memory normalized Redux state + RTK Query synchronization**, **tiered disk image caching**, and **lightweight list projections** so cold startup reaches interactive state in `<3s` from SQLite while keeping list scrolling at a steady `60fps`.

## 2. Data Flow (`API → Cache → UI`)

```mermaid
flowchart LR
    API["Dog API v2<br/>/groups + 6x /breeds (48/page)<br/>/breeds/:id"]
    RTKQ["RTK Query + Retry<br/>(Exponential Backoff + Jitter)"]
    GUARD["Runtime Type Guards<br/>(unknown → Typed DTOs)"]
    TX["Breed Transformers<br/>(Size Band, Coat Normalization,<br/>BreedSummary Projection)"]
    SQLITE[("SQLite (op-sqlite)<br/>groups, breeds, breed_images,<br/>image_cache, sync_meta")]
    REDUX["Redux Toolkit Store<br/>(createEntityAdapter:<br/>summaries + details + groups)"]
    IMGCACHE["Tiered Disk Image Cache<br/>(thumb -> medium -> large<br/>50 MiB LRU Budget)"]
    UI["React Native UI<br/>BreedList (FlashList)<br/>BreedDetail (Overview/Traits/Gallery)"]

    API --> RTKQ --> GUARD --> TX
    TX -->|Atomic Transaction| SQLITE
    SQLITE -->|Cold Hydration <3s| REDUX
    TX -->|Normalized Upsert| REDUX
    REDUX --> UI
    UI -->|Request thumb or medium/large| IMGCACHE
    IMGCACHE <-->|LRU Index| SQLITE
```

## 3. SQLite Schema Design

Database file: `dog_breeds.db` (managed via `@op-engineering/op-sqlite` in `src/service/database.ts`).

```sql
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  breed_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS breeds (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  group_id TEXT,
  group_name TEXT NOT NULL,
  description TEXT NOT NULL,
  hypoallergenic INTEGER NOT NULL DEFAULT 0,
  life_min INTEGER,
  life_max INTEGER,
  male_weight_min REAL,
  male_weight_max REAL,
  female_weight_min REAL,
  female_weight_max REAL,
  male_height_min REAL,
  male_height_max REAL,
  female_height_min REAL,
  female_height_max REAL,
  size_band TEXT NOT NULL,
  coat_length TEXT,
  coat_type TEXT,
  coat_colors_json TEXT NOT NULL,
  origin_era TEXT,
  origin_region TEXT,
  origin_country TEXT,
  traits_json TEXT NOT NULL,
  other_names_json TEXT NOT NULL,
  recognized_by_json TEXT NOT NULL,
  sources_json TEXT NOT NULL,
  primary_thumb_url TEXT,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_breeds_group_name ON breeds(group_id, name);

CREATE TABLE IF NOT EXISTS breed_images (
  id TEXT PRIMARY KEY NOT NULL,
  breed_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  url TEXT NOT NULL,
  thumb_url TEXT NOT NULL,
  medium_url TEXT NOT NULL,
  large_url TEXT NOT NULL,
  author TEXT,
  license TEXT,
  license_url TEXT,
  source TEXT,
  source_url TEXT,
  FOREIGN KEY (breed_id) REFERENCES breeds(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_breed_images_breed ON breed_images(breed_id, position);

CREATE TABLE IF NOT EXISTS image_cache (
  cache_key TEXT PRIMARY KEY NOT NULL,
  image_id TEXT NOT NULL,
  variant TEXT NOT NULL,
  remote_url TEXT NOT NULL,
  local_path TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  last_accessed_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_image_cache_lru ON image_cache(last_accessed_at ASC);

CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
```

### Why Separate `breeds` Projection Columns vs. `breed_images`?
- **Fast Startup Hydration**: On app launch, `hydrateSummariesFromDb()` selects only the lightweight columns needed by `BreedSummary` (no `description`, no `sources_json`, no 9–10 image arrays), hydrating all 283 rows into Redux in a single query.
- **On-Demand Detail Enrichment**: When a user opens `BreedDetailScreen`, `hydrateDetailFromDb(breedId)` loads full traits, origin, sources, and ordered `breed_images` with attribution while `GET /api/v2/breeds/:id` refreshes the record in the background when online.

## 4. Pagination, Retry & Partial-Failure Handling

Dog API v2 exposes 283 breeds at up to 48 records per page (6 pages):
1. Fetch `GET /api/v2/groups` and `GET /api/v2/breeds?page[number]=1&page[size]=48` concurrently.
2. Read `meta.pagination.last` (6 for `page[size]=48`) and fetch pages `2..last` with bounded concurrency (`2` concurrent requests at a time) to avoid mobile socket saturation.
3. Each page request uses exponential backoff with jitter (`500ms * 2^attempt + random(0..250ms)`, max 3 retries) for transient network errors, `429`, and `5xx` responses.
4. **Partial Failure Semantics**:
   - If some pages succeed and others fail after retries, successfully fetched breeds are validated and merged into SQLite + Redux without deleting existing cached breeds from missed pages.
   - `sync_meta` preserves the last full sync timestamp while recording `partialError` state so the UI displays cached data alongside a non-blocking warning banner with a manual **Retry** action.

## 5. Tiered Image Caching & Size Budget

Each breed carries up to 10 images with `thumb`, `medium`, `large`, and `url` variants:
- **List Rows (`BreedRow`)**: Request and cache **only `thumb`** (~10–25 KB/image). Even if all 283 primary thumbnails are cached, total usage is ~4–7 MB.
- **Detail Gallery (`BreedDetailScreen`)**: Initially display cached `thumb` immediately (zero layout shift / instant visual) while upgrading on demand to **`medium`** (`~60–150 KB`) for the visible slide and pre-warming adjacent slide `medium` variants. Users can inspect the full attribution (`author`, `license`, `source`) on every slide.
- **LRU Budget Enforcement**: `image_cache` tracks `byte_size` and `last_accessed_at`. Before or after inserting a new cached file, if total cached bytes exceed `IMAGE_CACHE_MAX_BYTES` (default `52,428,800` bytes / 50 MiB), the oldest-accessed files are unlinked from disk and removed from SQLite in an atomic transaction.

## 6. Module & Directory Layout

```text
specs/
└── NativeImageCache.ts          # Native disk image downloader & cache stats spec
src/
├── __tests__/                   # Jest unit, integration, and component tests
├── api/                         # RTK Query API slice + retry/pagination merger
├── app/                         # Root provider, hydration gate, sync coordinator
├── assets/                      # Placeholder/fallback asset definitions
├── components/                  # Memoized rows, sticky headers, MultiSelectDropdown, ErrorBoundary
├── config/                      # Typed env wrapper, theme tokens, domain constants
├── navigation/                  # Type-safe React Navigation native stack (List, Filters, Detail)
├── redux/                       # Store, normalized breedsSlice, filtersSlice
├── screens/                     # BreedListScreen, BreedFiltersScreen, BreedDetailScreen
├── service/                     # SQLite repository, LRU image cache, NetInfo sync
├── static/                      # Filter definitions and UI strings
├── types/                       # API DTOs, domain models, navigation types
└── utils/                       # Strict unknown type guards, transformers, filtering
```
