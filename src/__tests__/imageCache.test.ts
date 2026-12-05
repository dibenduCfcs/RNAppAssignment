import type { DB, QueryResult, Scalar, SQLBatchTuple } from '@op-engineering/op-sqlite';
import { NativeImageCacheSpec } from '../../specs/NativeImageCache';
import {
  ImageCacheDbEntry,
  setDatabaseForTesting,
} from '../service/database';
import { BoundedImageCacheService } from '../service/imageCache';

function createInMemoryImageCacheDb(): DB {
  const rows = new Map<string, ImageCacheDbEntry>();

  const execute = async (
    query: string,
    params: Scalar[] = [],
  ): Promise<QueryResult> => {
    if (query.startsWith('SELECT * FROM image_cache WHERE cache_key')) {
      const key = String(params[0] ?? '');
      const hit = rows.get(key);
      return {
        rowsAffected: 0,
        rows: hit
          ? [
              {
                cache_key: hit.cacheKey,
                image_id: hit.imageId,
                variant: hit.variant,
                remote_url: hit.remoteUrl,
                local_path: hit.localPath,
                byte_size: hit.byteSize,
                last_accessed_at: hit.lastAccessedAt,
              },
            ]
          : [],
      };
    }

    if (query.startsWith('UPDATE image_cache SET last_accessed_at')) {
      const ts = Number(params[0] ?? 0);
      const key = String(params[1] ?? '');
      const hit = rows.get(key);
      if (hit) {
        hit.lastAccessedAt = ts;
      }
      return { rowsAffected: hit ? 1 : 0, rows: [] };
    }

    if (query.startsWith('INSERT OR REPLACE INTO image_cache')) {
      const entry: ImageCacheDbEntry = {
        cacheKey: String(params[0] ?? ''),
        imageId: String(params[1] ?? ''),
        variant:
          params[2] === 'medium' || params[2] === 'large'
            ? params[2]
            : 'thumb',
        remoteUrl: String(params[3] ?? ''),
        localPath: String(params[4] ?? ''),
        byteSize: Number(params[5] ?? 0),
        lastAccessedAt: Number(params[6] ?? 0),
      };
      rows.set(entry.cacheKey, entry);
      return { rowsAffected: 1, rows: [] };
    }

    if (query.includes('SUM(byte_size)')) {
      let total = 0;
      for (const item of rows.values()) {
        total += item.byteSize;
      }
      return {
        rowsAffected: 0,
        rows: [{ total_bytes: total, entry_count: rows.size }],
      };
    }

    if (query.startsWith('SELECT * FROM image_cache ORDER BY last_accessed_at ASC')) {
      const limit = Number(params[0] ?? 30);
      const sorted = Array.from(rows.values())
        .sort((a, b) => a.lastAccessedAt - b.lastAccessedAt)
        .slice(0, limit);
      return {
        rowsAffected: 0,
        rows: sorted.map(hit => ({
          cache_key: hit.cacheKey,
          image_id: hit.imageId,
          variant: hit.variant,
          remote_url: hit.remoteUrl,
          local_path: hit.localPath,
          byte_size: hit.byteSize,
          last_accessed_at: hit.lastAccessedAt,
        })),
      };
    }

    if (query.startsWith('DELETE FROM image_cache WHERE cache_key')) {
      const key = String(params[0] ?? '');
      rows.delete(key);
      return { rowsAffected: 1, rows: [] };
    }

    return { rowsAffected: 0, rows: [] };
  };

  return {
    execute,
    executeBatch: async (commands: SQLBatchTuple[]) => {
      for (const [q, p] of commands) {
        if (Array.isArray(p) && Array.isArray(p[0])) {
          for (const rowParams of p as Scalar[][]) {
            await execute(q, rowParams);
          }
        } else {
          await execute(q, (p as Scalar[] | undefined) ?? []);
        }
      }
      return { rowsAffected: commands.length };
    },
  } as unknown as DB;
}

describe('BoundedImageCacheService', () => {
  afterEach(() => {
    setDatabaseForTesting(null);
  });

  it('caches variants on disk, returns instant thumb preview, and evicts LRU entries over budget', async () => {
    setDatabaseForTesting(createInMemoryImageCacheDb());

    const storedFiles = new Set<string>();
    const nativeMock: NativeImageCacheSpec = {
      downloadToCache: jest.fn(async (_url, cacheKey) => {
        const localPath = `file:///cache/${cacheKey}.img`;
        storedFiles.add(localPath);
        return { localPath, byteSize: 600 };
      }),
      fileExists: jest.fn(async localPath => storedFiles.has(localPath)),
      deleteFile: jest.fn(async localPath => {
        storedFiles.delete(localPath);
      }),
      clearCacheDir: jest.fn(async () => {
        storedFiles.clear();
      }),
    };

    const cache = new BoundedImageCacheService(1000, nativeMock);

    const first = await cache.resolveImageUri(
      'img-1',
      'thumb',
      'https://images.dogapi.dog/1-thumb',
    );
    expect(first).toBe('file:///cache/img-1_thumb.img');

    // Gallery asks for best preview for medium -> gets cached thumb immediately
    const preview = await cache.getBestCachedUri('img-1', 'medium');
    expect(preview).toBe('file:///cache/img-1_thumb.img');

    // Downloading second 600-byte image pushes total to 1200 > 1000 budget -> LRU evicts img-1_thumb
    const second = await cache.resolveImageUri(
      'img-2',
      'thumb',
      'https://images.dogapi.dog/2-thumb',
    );
    expect(second).toBe('file:///cache/img-2_thumb.img');
    expect(nativeMock.deleteFile).toHaveBeenCalledWith(
      'file:///cache/img-1_thumb.img',
    );
    expect(storedFiles.has('file:///cache/img-1_thumb.img')).toBe(false);
    expect(storedFiles.has('file:///cache/img-2_thumb.img')).toBe(true);
  });
});
