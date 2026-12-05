import { open, type DB, type Scalar, type SQLBatchTuple } from '@op-engineering/op-sqlite';
import {
  BreedDetail,
  BreedGroup,
  BreedImage,
  BreedOrigin,
  BreedSource,
  BreedSummary,
  BreedTraits,
  ImageVariant,
  NumericRange,
  SizeBand,
  SyncMetadata,
} from '../types/breed';
import {
  asFiniteNumber,
  asNullableString,
  asStringArray,
  isRecord,
} from '../utils/typeGuards';

const DB_NAME = 'dog_breeds.db';

let dbInstance: DB | null = null;

function getDb(): DB {
  if (!dbInstance) {
    dbInstance = open({ name: DB_NAME });
  }
  return dbInstance;
}

export function setDatabaseForTesting(mockDb: DB | null): void {
  dbInstance = mockDb;
}

function asString(value: Scalar | undefined, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: Scalar | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asNullableNumber(value: Scalar | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asSizeBand(value: Scalar | undefined): SizeBand {
  if (
    value === 'small' ||
    value === 'medium' ||
    value === 'large' ||
    value === 'giant'
  ) {
    return value;
  }
  return 'medium';
}

function safeJsonParse(raw: Scalar | undefined): unknown {
  if (typeof raw !== 'string' || !raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function parseTraitsJson(raw: Scalar | undefined): BreedTraits {
  const parsed = safeJsonParse(raw);
  if (!isRecord(parsed)) {
    return {
      energy: 3,
      barking: 3,
      drooling: 1,
      grooming: 3,
      shedding: 3,
      trainability: 3,
      good_with_dogs: 3,
      exercise_minutes: 45,
      apartment_friendly: 3,
      good_with_children: 3,
      good_with_strangers: 3,
      temperament: [],
    };
  }
  return {
    energy: asFiniteNumber(parsed.energy, 3),
    barking: asFiniteNumber(parsed.barking, 3),
    drooling: asFiniteNumber(parsed.drooling, 1),
    grooming: asFiniteNumber(parsed.grooming, 3),
    shedding: asFiniteNumber(parsed.shedding, 3),
    trainability: asFiniteNumber(parsed.trainability, 3),
    good_with_dogs: asFiniteNumber(parsed.good_with_dogs, 3),
    exercise_minutes: asFiniteNumber(parsed.exercise_minutes, 45),
    apartment_friendly: asFiniteNumber(parsed.apartment_friendly, 3),
    good_with_children: asFiniteNumber(parsed.good_with_children, 3),
    good_with_strangers: asFiniteNumber(parsed.good_with_strangers, 3),
    temperament: asStringArray(parsed.temperament),
  };
}

function parseSourcesJson(raw: Scalar | undefined): BreedSource[] {
  const parsed = safeJsonParse(raw);
  if (!Array.isArray(parsed)) {
    return [];
  }
  const sources: BreedSource[] = [];
  for (const item of parsed) {
    if (isRecord(item) && typeof item.url === 'string') {
      sources.push({
        url: item.url,
        title: typeof item.title === 'string' ? item.title : item.url,
      });
    }
  }
  return sources;
}

function buildRange(
  minVal: Scalar | undefined,
  maxVal: Scalar | undefined,
): NumericRange | null {
  const min = asNullableNumber(minVal);
  const max = asNullableNumber(maxVal);
  if (min === null || max === null) {
    return null;
  }
  return { min, max };
}

export async function initializeDatabase(): Promise<void> {
  const db = getDb();
  await db.execute('PRAGMA foreign_keys = ON;');
  await db.execute('PRAGMA journal_mode = WAL;');

  await db.executeBatch([
    [
      `CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        breed_count INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );`,
    ],
    [
      `CREATE TABLE IF NOT EXISTS breeds (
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
        primary_image_id TEXT,
        updated_at INTEGER NOT NULL
      );`,
    ],
    [
      'CREATE INDEX IF NOT EXISTS idx_breeds_group_name ON breeds(group_id, name);',
    ],
    [
      `CREATE TABLE IF NOT EXISTS breed_images (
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
      );`,
    ],
    [
      'CREATE INDEX IF NOT EXISTS idx_breed_images_breed ON breed_images(breed_id, position);',
    ],
    [
      `CREATE TABLE IF NOT EXISTS image_cache (
        cache_key TEXT PRIMARY KEY NOT NULL,
        image_id TEXT NOT NULL,
        variant TEXT NOT NULL,
        remote_url TEXT NOT NULL,
        local_path TEXT NOT NULL,
        byte_size INTEGER NOT NULL,
        last_accessed_at INTEGER NOT NULL
      );`,
    ],
    [
      'CREATE INDEX IF NOT EXISTS idx_image_cache_lru ON image_cache(last_accessed_at ASC);',
    ],
    [
      `CREATE TABLE IF NOT EXISTS sync_meta (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );`,
    ],
  ]);
}

function buildBreedUpsertCommands(
  breeds: readonly BreedDetail[],
  nowMs: number,
): SQLBatchTuple[] {
  const commands: SQLBatchTuple[] = [];
  for (const breed of breeds) {
    commands.push([
      `INSERT OR REPLACE INTO breeds (
        id, name, group_id, group_name, description, hypoallergenic,
        life_min, life_max, male_weight_min, male_weight_max,
        female_weight_min, female_weight_max, male_height_min, male_height_max,
        female_height_min, female_height_max, size_band, coat_length, coat_type,
        coat_colors_json, origin_era, origin_region, origin_country,
        traits_json, other_names_json, recognized_by_json, sources_json,
        primary_thumb_url, primary_image_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        breed.id,
        breed.name,
        breed.groupId,
        breed.groupName,
        breed.description,
        breed.hypoallergenic ? 1 : 0,
        breed.life?.min ?? null,
        breed.life?.max ?? null,
        breed.maleWeight?.min ?? null,
        breed.maleWeight?.max ?? null,
        breed.femaleWeight?.min ?? null,
        breed.femaleWeight?.max ?? null,
        breed.maleHeight?.min ?? null,
        breed.maleHeight?.max ?? null,
        breed.femaleHeight?.min ?? null,
        breed.femaleHeight?.max ?? null,
        breed.sizeBand,
        breed.coatLength,
        breed.coatType,
        JSON.stringify(breed.coat?.colors ?? []),
        breed.origin?.era ?? null,
        breed.origin?.region ?? null,
        breed.origin?.country ?? null,
        JSON.stringify(breed.traits),
        JSON.stringify(breed.otherNames),
        JSON.stringify(breed.recognizedBy),
        JSON.stringify(breed.sources),
        breed.primaryThumbUrl,
        breed.primaryImageId,
        nowMs,
      ],
    ]);

    commands.push([
      'DELETE FROM breed_images WHERE breed_id = ?;',
      [breed.id],
    ]);

    breed.images.forEach((img, position) => {
      commands.push([
        `INSERT OR REPLACE INTO breed_images (
          id, breed_id, position, url, thumb_url, medium_url, large_url,
          author, license, license_url, source, source_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          img.id,
          breed.id,
          position,
          img.url,
          img.thumb,
          img.medium,
          img.large,
          img.attribution.author,
          img.attribution.license,
          img.attribution.licenseUrl,
          img.attribution.source,
          img.attribution.sourceUrl,
        ],
      ]);
    });
  }
  return commands;
}

export async function persistGroupsAndBreeds(
  groups: readonly BreedGroup[],
  breeds: readonly BreedDetail[],
  syncMeta: SyncMetadata,
  clearExistingBreeds = false,
): Promise<void> {
  const db = getDb();
  const nowMs = Date.now();
  const commands: SQLBatchTuple[] = [];

  if (clearExistingBreeds) {
    commands.push(['DELETE FROM breed_images;']);
    commands.push(['DELETE FROM breeds;']);
  }

  for (const group of groups) {
    commands.push([
      `INSERT OR REPLACE INTO groups (id, name, breed_count, updated_at)
       VALUES (?, ?, ?, ?);`,
      [group.id, group.name, group.breedCount, nowMs],
    ]);
  }

  commands.push(...buildBreedUpsertCommands(breeds, nowMs));

  commands.push([
    'INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?);',
    ['sync_state', JSON.stringify(syncMeta)],
  ]);

  await db.executeBatch(commands);
}

export async function persistSingleBreed(breed: BreedDetail): Promise<void> {
  const db = getDb();
  const commands = buildBreedUpsertCommands([breed], Date.now());
  await db.executeBatch(commands);
}

export async function persistSyncMeta(syncMeta: SyncMetadata): Promise<void> {
  const db = getDb();
  await db.execute(
    'INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?);',
    ['sync_state', JSON.stringify(syncMeta)],
  );
}

export async function loadCachedAppState(): Promise<{
  groups: BreedGroup[];
  summaries: BreedSummary[];
  syncMeta: SyncMetadata | null;
}> {
  const db = getDb();

  const [groupsRes, breedsRes, metaRes] = await Promise.all([
    db.execute('SELECT id, name, breed_count FROM groups ORDER BY name ASC;'),
    db.execute(
      `SELECT id, name, group_id, group_name, hypoallergenic, size_band,
              coat_length, coat_type, traits_json, other_names_json,
              primary_thumb_url, primary_image_id, updated_at
       FROM breeds ORDER BY name ASC;`,
    ),
    db.execute('SELECT value FROM sync_meta WHERE key = ?;', ['sync_state']),
  ]);

  const groups: BreedGroup[] = groupsRes.rows.map(row => ({
    id: asString(row.id),
    name: asString(row.name),
    breedCount: asNumber(row.breed_count, 0),
  }));

  const summaries: BreedSummary[] = breedsRes.rows.map(row => {
    const traits = parseTraitsJson(row.traits_json);
    const otherNames = asStringArray(safeJsonParse(row.other_names_json));
    return {
      id: asString(row.id),
      name: asString(row.name),
      otherNames,
      groupId: asString(row.group_id, 'ungrouped'),
      groupName: asString(row.group_name, 'Other Breeds'),
      sizeBand: asSizeBand(row.size_band),
      coatLength: asNullableString(row.coat_length),
      coatType: asNullableString(row.coat_type),
      hypoallergenic: asNumber(row.hypoallergenic, 0) === 1,
      primaryThumbUrl: asNullableString(row.primary_thumb_url),
      primaryImageId: asNullableString(row.primary_image_id),
      temperamentPreview: traits.temperament.slice(0, 3),
      traits,
      updatedAt: asNumber(row.updated_at, 0),
    };
  });

  let syncMeta: SyncMetadata | null = null;
  const metaRaw = metaRes.rows[0]?.value;
  const parsedMeta = safeJsonParse(metaRaw);
  if (isRecord(parsedMeta)) {
    const statusRaw = parsedMeta.status;
    const status =
      statusRaw === 'idle' ||
      statusRaw === 'syncing' ||
      statusRaw === 'error' ||
      statusRaw === 'partial'
        ? statusRaw
        : 'idle';
    const pagesFetched = asFiniteNumber(parsedMeta.pagesFetched, 0);
    const totalPages = asFiniteNumber(parsedMeta.totalPages, 0);
    const totalRecords = asFiniteNumber(parsedMeta.totalRecords, summaries.length);
    const hasMore =
      typeof parsedMeta.hasMore === 'boolean'
        ? parsedMeta.hasMore
        : pagesFetched > 0 && pagesFetched < totalPages;
    syncMeta = {
      lastSyncedAt:
        typeof parsedMeta.lastSyncedAt === 'number'
          ? parsedMeta.lastSyncedAt
          : null,
      status,
      errorMessage: asNullableString(parsedMeta.errorMessage),
      pagesFetched,
      totalPages,
      totalRecords,
      recordCount: asFiniteNumber(parsedMeta.recordCount, summaries.length),
      hasMore,
      isLoadingMore: false,
    };
  }

  return { groups, summaries, syncMeta };
}

export async function loadBreedDetailFromDb(
  breedId: string,
): Promise<BreedDetail | null> {
  const db = getDb();
  const [breedRes, imagesRes] = await Promise.all([
    db.execute('SELECT * FROM breeds WHERE id = ? LIMIT 1;', [breedId]),
    db.execute(
      'SELECT * FROM breed_images WHERE breed_id = ? ORDER BY position ASC;',
      [breedId],
    ),
  ]);

  const row = breedRes.rows[0];
  if (!row) {
    return null;
  }

  const traits = parseTraitsJson(row.traits_json);
  const otherNames = asStringArray(safeJsonParse(row.other_names_json));
  const recognizedBy = asStringArray(safeJsonParse(row.recognized_by_json));
  const coatColors = asStringArray(safeJsonParse(row.coat_colors_json));
  const sources = parseSourcesJson(row.sources_json);

  const images: BreedImage[] = imagesRes.rows.map(imgRow => ({
    id: asString(imgRow.id),
    url: asString(imgRow.url),
    thumb: asString(imgRow.thumb_url),
    medium: asString(imgRow.medium_url),
    large: asString(imgRow.large_url),
    attribution: {
      author: asNullableString(imgRow.author),
      license: asNullableString(imgRow.license),
      licenseUrl: asNullableString(imgRow.license_url),
      source: asNullableString(imgRow.source),
      sourceUrl: asNullableString(imgRow.source_url),
    },
  }));

  const originEra = asNullableString(row.origin_era);
  const originRegion = asNullableString(row.origin_region);
  const originCountry = asNullableString(row.origin_country);
  const origin: BreedOrigin | null =
    originEra || originRegion || originCountry
      ? { era: originEra, region: originRegion, country: originCountry }
      : null;

  const coatLength = asNullableString(row.coat_length);
  const coatType = asNullableString(row.coat_type);

  return {
    id: asString(row.id),
    name: asString(row.name),
    otherNames,
    groupId: asString(row.group_id, 'ungrouped'),
    groupName: asString(row.group_name, 'Other Breeds'),
    sizeBand: asSizeBand(row.size_band),
    coatLength,
    coatType,
    hypoallergenic: asNumber(row.hypoallergenic, 0) === 1,
    primaryThumbUrl: asNullableString(row.primary_thumb_url),
    primaryImageId: asNullableString(row.primary_image_id),
    temperamentPreview: traits.temperament.slice(0, 3),
    traits,
    updatedAt: asNumber(row.updated_at, 0),
    description: asString(row.description),
    life: buildRange(row.life_min, row.life_max),
    maleWeight: buildRange(row.male_weight_min, row.male_weight_max),
    femaleWeight: buildRange(row.female_weight_min, row.female_weight_max),
    maleHeight: buildRange(row.male_height_min, row.male_height_max),
    femaleHeight: buildRange(row.female_height_min, row.female_height_max),
    origin,
    coat:
      coatLength || coatType || coatColors.length > 0
        ? { type: coatType, length: coatLength, colors: coatColors }
        : null,
    recognizedBy,
    sources,
    images,
  };
}

export interface ImageCacheDbEntry {
  cacheKey: string;
  imageId: string;
  variant: ImageVariant;
  remoteUrl: string;
  localPath: string;
  byteSize: number;
  lastAccessedAt: number;
}

export async function getCachedImageRecord(
  cacheKey: string,
): Promise<ImageCacheDbEntry | null> {
  const db = getDb();
  const res = await db.execute(
    'SELECT * FROM image_cache WHERE cache_key = ? LIMIT 1;',
    [cacheKey],
  );
  const row = res.rows[0];
  if (!row) {
    return null;
  }
  const variantRaw = row.variant;
  const variant: ImageVariant =
    variantRaw === 'medium' || variantRaw === 'large' ? variantRaw : 'thumb';
  return {
    cacheKey: asString(row.cache_key),
    imageId: asString(row.image_id),
    variant,
    remoteUrl: asString(row.remote_url),
    localPath: asString(row.local_path),
    byteSize: asNumber(row.byte_size, 0),
    lastAccessedAt: asNumber(row.last_accessed_at, 0),
  };
}

export async function touchCachedImage(
  cacheKey: string,
  accessedAt = Date.now(),
): Promise<void> {
  const db = getDb();
  await db.execute(
    'UPDATE image_cache SET last_accessed_at = ? WHERE cache_key = ?;',
    [accessedAt, cacheKey],
  );
}

export async function upsertCachedImageRecord(
  entry: ImageCacheDbEntry,
): Promise<void> {
  const db = getDb();
  await db.execute(
    `INSERT OR REPLACE INTO image_cache (
      cache_key, image_id, variant, remote_url, local_path, byte_size, last_accessed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      entry.cacheKey,
      entry.imageId,
      entry.variant,
      entry.remoteUrl,
      entry.localPath,
      entry.byteSize,
      entry.lastAccessedAt,
    ],
  );
}

export async function getImageCacheStats(): Promise<{
  totalBytes: number;
  entryCount: number;
}> {
  const db = getDb();
  const res = await db.execute(
    'SELECT COALESCE(SUM(byte_size), 0) AS total_bytes, COUNT(*) AS entry_count FROM image_cache;',
  );
  const row = res.rows[0];
  return {
    totalBytes: asNumber(row?.total_bytes, 0),
    entryCount: asNumber(row?.entry_count, 0),
  };
}

export async function getOldestCachedImages(
  limit = 40,
): Promise<ImageCacheDbEntry[]> {
  const db = getDb();
  const res = await db.execute(
    'SELECT * FROM image_cache ORDER BY last_accessed_at ASC LIMIT ?;',
    [limit],
  );
  return res.rows.map(row => {
    const variantRaw = row.variant;
    const variant: ImageVariant =
      variantRaw === 'medium' || variantRaw === 'large' ? variantRaw : 'thumb';
    return {
      cacheKey: asString(row.cache_key),
      imageId: asString(row.image_id),
      variant,
      remoteUrl: asString(row.remote_url),
      localPath: asString(row.local_path),
      byteSize: asNumber(row.byte_size, 0),
      lastAccessedAt: asNumber(row.last_accessed_at, 0),
    };
  });
}

export async function deleteCachedImageRecords(
  cacheKeys: readonly string[],
): Promise<void> {
  if (cacheKeys.length === 0) {
    return;
  }
  const db = getDb();
  const commands: SQLBatchTuple[] = cacheKeys.map(key => [
    'DELETE FROM image_cache WHERE cache_key = ?;',
    [key],
  ]);
  await db.executeBatch(commands);
}

export async function clearImageCacheTable(): Promise<void> {
  const db = getDb();
  await db.execute('DELETE FROM image_cache;');
}
