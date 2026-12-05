import {
  DOG_API_BASE_URL,
  DOG_API_PAGE_SIZE,
  DOG_API_TIMEOUT_MS,
  IMAGE_CACHE_MAX_BYTES,
  SYNC_STALE_AFTER_MS,
} from '@env';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseBaseUrl(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return fallback;
  }
  return trimmed.replace(/\/+$/, '');
}

export interface AppConfig {
  apiBaseUrl: string;
  pageSize: number;
  requestTimeoutMs: number;
  imageCacheMaxBytes: number;
  syncStaleAfterMs: number;
}

export const APP_CONFIG: AppConfig = {
  apiBaseUrl: parseBaseUrl(DOG_API_BASE_URL, 'https://dogapi.dog/api/v2'),
  pageSize: parsePositiveInt(DOG_API_PAGE_SIZE, 48),
  requestTimeoutMs: parsePositiveInt(DOG_API_TIMEOUT_MS, 15000),
  imageCacheMaxBytes: parsePositiveInt(
    IMAGE_CACHE_MAX_BYTES,
    50 * 1024 * 1024,
  ),
  syncStaleAfterMs: parsePositiveInt(SYNC_STALE_AFTER_MS, 6 * 60 * 60 * 1000),
};
