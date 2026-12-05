import {
  deriveSizeBand,
  formatRange,
  formatRelativeTime,
  matchesCoatFilter,
  transformBreedDto,
} from '../utils/breedTransformers';

describe('breedTransformers', () => {
  it('derives accurate size bands from adult weight and height fallback', () => {
    expect(
      deriveSizeBand({ min: 3, max: 5 }, { min: 3, max: 5 }, null, null),
    ).toBe('small');
    expect(
      deriveSizeBand({ min: 14, max: 18 }, { min: 12, max: 16 }, null, null),
    ).toBe('medium');
    expect(
      deriveSizeBand({ min: 30, max: 36 }, { min: 26, max: 32 }, null, null),
    ).toBe('large');
    expect(
      deriveSizeBand({ min: 55, max: 75 }, { min: 48, max: 62 }, null, null),
    ).toBe('giant');
    expect(
      deriveSizeBand(null, null, { min: 25, max: 30 }, { min: 23, max: 28 }),
    ).toBe('small');
  });

  it('matches wire coat in coat.type as well as length in coat.length', () => {
    expect(matchesCoatFilter('short', 'wire', ['wire'])).toBe(true);
    expect(matchesCoatFilter('medium', 'double', ['medium'])).toBe(true);
    expect(matchesCoatFilter('long', 'double', ['short'])).toBe(false);
    expect(matchesCoatFilter('short', 'smooth', [])).toBe(true);
  });

  it('transforms BreedDto into normalized BreedDetail with group name', () => {
    const groupsMap = new Map<string, string>([['grp-1', 'Terrier Group']]);
    const detail = transformBreedDto(
      {
        id: 'b-1',
        type: 'breed',
        attributes: {
          name: 'Airedale Terrier',
          description: 'King of Terriers',
          life: { min: 11, max: 14 },
          male_weight: { min: 23, max: 29 },
          female_weight: { min: 18, max: 25 },
          male_height: { min: 58, max: 61 },
          female_height: { min: 56, max: 58 },
          hypoallergenic: true,
          origin: { era: '19th century', region: 'Yorkshire', country: 'UK' },
          coat: { type: 'wire', length: 'short', colors: ['tan', 'black'] },
          traits: {
            energy: 4,
            barking: 3,
            drooling: 1,
            grooming: 3,
            shedding: 1,
            temperament: ['confident', 'alert', 'friendly', 'courageous'],
            trainability: 4,
            good_with_dogs: 3,
            exercise_minutes: 60,
            apartment_friendly: 3,
            good_with_children: 4,
            good_with_strangers: 3,
          },
          other_names: ['Waterside Terrier'],
          recognized_by: ['AKC'],
          sources: [],
          images: [],
        },
        relationships: { group: { data: { id: 'grp-1', type: 'group' } } },
      },
      groupsMap,
      1000,
    );

    expect(detail.groupName).toBe('Terrier Group');
    expect(detail.sizeBand).toBe('medium');
    expect(detail.temperamentPreview).toEqual([
      'confident',
      'alert',
      'friendly',
    ]);
  });

  it('formats numeric ranges and relative sync timestamps cleanly', () => {
    expect(formatRange({ min: 10, max: 12 }, 'years')).toBe('10–12 years');
    expect(formatRange({ min: 12, max: 12 }, 'kg')).toBe('12 kg');
    expect(formatRange(null, 'cm')).toBe('Not specified');

    const now = 1_700_000_000_000;
    expect(formatRelativeTime(null, now)).toBe('Never synced');
    expect(formatRelativeTime(now - 20_000, now)).toBe('Last synced just now');
    expect(formatRelativeTime(now - 2 * 3_600_000, now)).toBe(
      'Last synced 2 hours ago',
    );
  });
});
