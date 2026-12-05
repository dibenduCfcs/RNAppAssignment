import {
  parseBreedDto,
  parseGroupDto,
  parsePaginatedBreedsResponse,
} from '../utils/typeGuards';

describe('typeGuards', () => {
  it('parses valid Dog API v2 breed DTO with null attribution fields', () => {
    const raw: unknown = {
      id: 'breed-1',
      type: 'breed',
      attributes: {
        name: ' Affenpinscher ',
        description: 'Playful toy breed.',
        life: { min: 14, max: 16 },
        male_weight: { min: 4, max: 6 },
        female_weight: { min: 4, max: 6 },
        male_height: { min: 23, max: 29 },
        female_height: { min: 23, max: 29 },
        hypoallergenic: true,
        origin: { era: '17th century', region: 'Central Europe', country: 'Germany' },
        coat: { type: 'wire', length: 'short', colors: ['black'] },
        traits: {
          energy: 3,
          barking: 3,
          drooling: 1,
          grooming: 3,
          shedding: 2,
          temperament: ['curious', 'playful'],
          trainability: 3,
          good_with_dogs: 3,
          exercise_minutes: 30,
          apartment_friendly: 5,
          good_with_children: 3,
          good_with_strangers: 2,
        },
        other_names: ['Monkey Terrier'],
        recognized_by: ['AKC', 'FCI'],
        sources: [{ url: 'https://example.com', title: 'AKC' }],
        images: [
          {
            id: 'img-1',
            url: 'https://images.dogapi.dog/full.jpg',
            thumb: 'https://images.dogapi.dog/thumb.jpg',
            medium: 'https://images.dogapi.dog/med.jpg',
            large: 'https://images.dogapi.dog/large.jpg',
            attribution: {
              author: 'Robert Leighton',
              license: 'Public domain',
              license_url: null,
              source: 'wikimedia_commons',
              source_url: null,
            },
          },
        ],
      },
      relationships: {
        group: { data: { id: 'grp-toy', type: 'group' } },
      },
    };

    const parsed = parseBreedDto(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.attributes.name).toBe('Affenpinscher');
    expect(parsed?.attributes.images[0]?.attribution.license_url).toBeNull();
  });

  it('rejects malformed breed records without id or name', () => {
    expect(parseBreedDto(null)).toBeNull();
    expect(parseBreedDto({ id: '', attributes: { name: 'Test' } })).toBeNull();
    expect(parseBreedDto({ id: '1', attributes: {} })).toBeNull();
  });

  it('parses paginated response and filters invalid items safely', () => {
    const raw: unknown = {
      data: [{ id: 'bad' }, { id: 'g1', attributes: { name: 'Poodle' } }],
      meta: { pagination: { current: 1, next: 2, last: 6, records: 283 } },
    };

    const parsed = parsePaginatedBreedsResponse(raw);
    expect(parsed?.data).toHaveLength(1);
    expect(parsed?.meta.pagination.last).toBe(6);
    expect(parsed?.meta.pagination.records).toBe(283);
  });

  it('parses group DTO cleanly', () => {
    const group = parseGroupDto({
      id: 'grp-1',
      type: 'group',
      attributes: { name: 'Herding Group' },
      relationships: { breeds: { data: [{ id: 'b1', type: 'breed' }] } },
    });
    expect(group?.attributes.name).toBe('Herding Group');
    expect(group?.relationships.breeds.data).toHaveLength(1);
  });
});
