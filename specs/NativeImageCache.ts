import { NativeModules } from 'react-native';

export interface CachedFileResult {
  localPath: string;
  byteSize: number;
}

export interface NativeImageCacheSpec {
  downloadToCache(url: string, cacheKey: string): Promise<CachedFileResult>;
  fileExists(localPath: string): Promise<boolean>;
  deleteFile(localPath: string): Promise<void>;
  clearCacheDir(): Promise<void>;
}

function isNativeImageCache(value: unknown): value is NativeImageCacheSpec {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.downloadToCache === 'function' &&
    typeof candidate.fileExists === 'function' &&
    typeof candidate.deleteFile === 'function' &&
    typeof candidate.clearCacheDir === 'function'
  );
}

const rawModule: unknown = NativeModules.DogImageCache;

/**
 * Native disk cache bridge for bounded offline image storage.
 * Falls back to null in unit-test or headless environments.
 */
export const NativeImageCache: NativeImageCacheSpec | null = isNativeImageCache(
  rawModule,
)
  ? rawModule
  : null;
