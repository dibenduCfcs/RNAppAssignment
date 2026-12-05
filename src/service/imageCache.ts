import { NativeImageCache, NativeImageCacheSpec } from '../../specs/NativeImageCache';
import { APP_CONFIG } from '../config/env';
import { ImageVariant } from '../types/breed';
import {
  clearImageCacheTable,
  deleteCachedImageRecords,
  getCachedImageRecord,
  getImageCacheStats,
  getOldestCachedImages,
  touchCachedImage,
  upsertCachedImageRecord,
} from './database';

export function buildImageCacheKey(
  imageId: string,
  variant: ImageVariant,
): string {
  return `${imageId}_${variant}`;
}

export class BoundedImageCacheService {
  private readonly inFlight = new Map<string, Promise<string>>();
  private readonly memoryResolved = new Map<string, string>();
  private maxBytes: number;
  private nativeModule: NativeImageCacheSpec | null;

  constructor(
    maxBytes = APP_CONFIG.imageCacheMaxBytes,
    nativeModule: NativeImageCacheSpec | null = NativeImageCache,
  ) {
    this.maxBytes = maxBytes;
    this.nativeModule = nativeModule;
  }

  public setMaxBytesForTesting(maxBytes: number): void {
    this.maxBytes = maxBytes;
  }

  public setNativeModuleForTesting(
    nativeModule: NativeImageCacheSpec | null,
  ): void {
    this.nativeModule = nativeModule;
    this.memoryResolved.clear();
    this.inFlight.clear();
  }

  /**
   * Synchronous in-memory lookup used by FlashList cells to render cached
   * thumbnails immediately with zero async bridge calls during fast scrolling.
   */
  public peekCachedUri(
    imageId: string | null,
    preferredVariant: ImageVariant,
  ): string | null {
    if (!imageId) {
      return null;
    }
    const order: ImageVariant[] =
      preferredVariant === 'large'
        ? ['large', 'medium', 'thumb']
        : preferredVariant === 'medium'
          ? ['medium', 'thumb']
          : ['thumb'];

    for (const variant of order) {
      const key = buildImageCacheKey(imageId, variant);
      const memHit = this.memoryResolved.get(key);
      if (memHit) {
        return memHit;
      }
    }
    return null;
  }

  /**
   * Returns the best already-cached local file URI across variants so the gallery
   * can render an instant thumbnail placeholder before upgrading to medium/large.
   */
  public async getBestCachedUri(
    imageId: string,
    preferredVariant: ImageVariant,
  ): Promise<string | null> {
    const order: ImageVariant[] =
      preferredVariant === 'large'
        ? ['large', 'medium', 'thumb']
        : preferredVariant === 'medium'
          ? ['medium', 'thumb']
          : ['thumb'];

    for (const variant of order) {
      const key = buildImageCacheKey(imageId, variant);
      const memHit = this.memoryResolved.get(key);
      if (memHit) {
        return memHit;
      }
      const record = await getCachedImageRecord(key);
      if (record && this.nativeModule) {
        const exists = await this.nativeModule.fileExists(record.localPath);
        if (exists) {
          this.memoryResolved.set(key, record.localPath);
          void touchCachedImage(key);
          return record.localPath;
        }
        await deleteCachedImageRecords([key]);
      }
    }
    return null;
  }

  /**
   * Resolves a local file:// URI for the requested image variant, downloading and
   * enforcing the configured LRU byte budget if not already cached.
   * Falls back to the remote URL if the native disk module is unavailable or offline.
   */
  public async resolveImageUri(
    imageId: string,
    variant: ImageVariant,
    remoteUrl: string,
  ): Promise<string> {
    if (!this.nativeModule) {
      return remoteUrl;
    }

    const cacheKey = buildImageCacheKey(imageId, variant);
    const memHit = this.memoryResolved.get(cacheKey);
    if (memHit) {
      void touchCachedImage(cacheKey);
      return memHit;
    }

    const existing = await getCachedImageRecord(cacheKey);
    if (existing) {
      const exists = await this.nativeModule.fileExists(existing.localPath);
      if (exists) {
        this.memoryResolved.set(cacheKey, existing.localPath);
        await touchCachedImage(cacheKey);
        return existing.localPath;
      }
      await deleteCachedImageRecords([cacheKey]);
    }

    const active = this.inFlight.get(cacheKey);
    if (active) {
      return active;
    }

    const downloadPromise = this.downloadAndCache(
      imageId,
      variant,
      cacheKey,
      remoteUrl,
    );
    this.inFlight.set(cacheKey, downloadPromise);
    try {
      return await downloadPromise;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  private async downloadAndCache(
    imageId: string,
    variant: ImageVariant,
    cacheKey: string,
    remoteUrl: string,
  ): Promise<string> {
    if (!this.nativeModule) {
      return remoteUrl;
    }

    try {
      const result = await this.nativeModule.downloadToCache(
        remoteUrl,
        cacheKey,
      );
      await upsertCachedImageRecord({
        cacheKey,
        imageId,
        variant,
        remoteUrl,
        localPath: result.localPath,
        byteSize: result.byteSize,
        lastAccessedAt: Date.now(),
      });
      this.memoryResolved.set(cacheKey, result.localPath);
      await this.enforceSizeBudget();
      return result.localPath;
    } catch {
      return remoteUrl;
    }
  }

  /**
   * Evicts least-recently-accessed files until total cached bytes <= maxBytes.
   */
  public async enforceSizeBudget(): Promise<number> {
    const stats = await getImageCacheStats();
    if (stats.totalBytes <= this.maxBytes) {
      return 0;
    }

    let remainingBytes = stats.totalBytes;
    let evictedCount = 0;

    while (remainingBytes > this.maxBytes) {
      const candidates = await getOldestCachedImages(30);
      if (candidates.length === 0) {
        break;
      }

      const keysToDelete: string[] = [];
      for (const item of candidates) {
        if (remainingBytes <= this.maxBytes) {
          break;
        }
        if (this.nativeModule) {
          await this.nativeModule.deleteFile(item.localPath);
        }
        this.memoryResolved.delete(item.cacheKey);
        keysToDelete.push(item.cacheKey);
        remainingBytes = Math.max(0, remainingBytes - item.byteSize);
        evictedCount += 1;
      }

      if (keysToDelete.length === 0) {
        break;
      }
      await deleteCachedImageRecords(keysToDelete);
    }

    return evictedCount;
  }

  public async clearAll(): Promise<void> {
    this.memoryResolved.clear();
    if (this.nativeModule) {
      await this.nativeModule.clearCacheDir();
    }
    await clearImageCacheTable();
  }
}

export const imageCacheService = new BoundedImageCacheService();
