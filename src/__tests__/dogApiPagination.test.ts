import { fetchAndMergeAllBreeds, fetchBreedsPage } from '../api/dogApi';

function makeApiBreed(id: string, name: string, groupId = 'grp-1') {
  return {
    id,
    type: 'breed',
    attributes: {
      name,
      description: `About ${name}`,
      life: { min: 10, max: 14 },
      male_weight: { min: 20, max: 25 },
      female_weight: { min: 18, max: 22 },
      male_height: { min: 50, max: 55 },
      female_height: { min: 48, max: 52 },
      hypoallergenic: false,
      origin: { era: '19th century', region: 'Europe', country: 'France' },
      coat: { type: 'double', length: 'medium', colors: ['brown'] },
      traits: {
        energy: 3,
        barking: 2,
        drooling: 1,
        grooming: 3,
        shedding: 3,
        temperament: ['loyal'],
        trainability: 4,
        good_with_dogs: 4,
        exercise_minutes: 45,
        apartment_friendly: 3,
        good_with_children: 4,
        good_with_strangers: 3,
      },
      other_names: [],
      recognized_by: ['AKC'],
      sources: [],
      images: [],
    },
    relationships: { group: { data: { id: groupId, type: 'group' } } },
  };
}

describe('fetchAndMergeAllBreeds pagination merger', () => {
  it('fetches 6 paginated pages and merges all 283 breeds cleanly', async () => {
    const fetcher = jest.fn(async (url: string) => {
      if (url.endsWith('/groups')) {
        return {
          data: [
            {
              id: 'grp-1',
              type: 'group',
              attributes: { name: 'Sporting Group' },
              relationships: { breeds: { data: [] } },
            },
          ],
        };
      }
      const match = /page\[number\]=(\d+)/.exec(url);
      const page = match ? Number(match[1]) : 1;
      const countOnPage = page === 6 ? 43 : 48;
      const startIndex = (page - 1) * 48;
      const data = Array.from({ length: countOnPage }, (_, idx) =>
        makeApiBreed(`breed-${startIndex + idx + 1}`, `Breed ${startIndex + idx + 1}`),
      );
      return {
        data,
        meta: {
          pagination: {
            current: page,
            next: page < 6 ? page + 1 : null,
            last: 6,
            records: 283,
          },
        },
      };
    });

    const windowProgress: Array<{ pagesFetched: number; count: number }> = [];
    const result = await fetchAndMergeAllBreeds(
      fetcher,
      'https://dogapi.dog/api/v2',
      48,
      batch => {
        windowProgress.push({
          pagesFetched: batch.pagesFetched,
          count: batch.breeds.length,
        });
      },
    );

    expect(result.breeds).toHaveLength(283);
    expect(result.pagesFetched).toBe(6);
    expect(result.totalPages).toBe(6);
    expect(result.failedPages).toEqual([]);
    expect(result.errorMessage).toBeNull();
    expect(result.breeds[0]?.groupName).toBe('Sporting Group');
    expect(windowProgress).toEqual([
      { pagesFetched: 1, count: 48 },
      { pagesFetched: 3, count: 96 },
      { pagesFetched: 5, count: 96 },
      { pagesFetched: 6, count: 43 },
    ]);
  });

  it('preserves succeeded pages when a subset of pages fails (partial failure)', async () => {
    const fetcher = jest.fn(async (url: string) => {
      if (url.endsWith('/groups')) {
        return { data: [] };
      }
      const match = /page\[number\]=(\d+)/.exec(url);
      const page = match ? Number(match[1]) : 1;
      if (page === 4) {
        throw new Error('HTTP 503');
      }
      return {
        data: [makeApiBreed(`breed-p${page}`, `Breed ${page}`)],
        meta: {
          pagination: { current: page, next: page < 6 ? page + 1 : null, last: 6, records: 6 },
        },
      };
    });

    const result = await fetchAndMergeAllBreeds(fetcher, 'https://dogapi.dog/api/v2', 48);

    expect(result.breeds).toHaveLength(5);
    expect(result.pagesFetched).toBe(5);
    expect(result.failedPages).toEqual([4]);
    expect(result.errorMessage).toContain('failed pages: 4');
  });

  it('fetches individual pages of 48 from page 1 to 6 sequentially via fetchBreedsPage', async () => {
    const fetcher = jest.fn(async (url: string) => {
      if (url.endsWith('/groups')) {
        return {
          data: [
            {
              id: 'grp-1',
              type: 'group',
              attributes: { name: 'Sporting Group' },
              relationships: { breeds: { data: [] } },
            },
          ],
        };
      }
      const match = /page\[number\]=(\d+)/.exec(url);
      const page = match ? Number(match[1]) : 1;
      const countOnPage = page === 6 ? 43 : 48;
      const startIndex = (page - 1) * 48;
      return {
        data: Array.from({ length: countOnPage }, (_, idx) =>
          makeApiBreed(`seq-${startIndex + idx + 1}`, `Breed ${startIndex + idx + 1}`),
        ),
        meta: {
          pagination: {
            current: page,
            next: page < 6 ? page + 1 : null,
            last: 6,
            records: 283,
          },
        },
      };
    });

    let totalCollected = 0;
    let groupsCache: Awaited<ReturnType<typeof fetchBreedsPage>>['groups'] = [];
    for (let page = 1; page <= 6; page++) {
      const pageRes = await fetchBreedsPage(
        page,
        groupsCache,
        fetcher,
        'https://dogapi.dog/api/v2',
        48,
      );
      groupsCache = pageRes.groups;
      totalCollected += pageRes.breeds.length;
      expect(pageRes.currentPage).toBe(page);
      expect(pageRes.totalPages).toBe(6);
      expect(pageRes.totalRecords).toBe(283);
    }

    expect(totalCollected).toBe(283);
  });
});
