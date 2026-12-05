export interface DogApiRangeDto {
  min: number;
  max: number;
}

export interface DogApiOriginDto {
  era: string | null;
  region: string | null;
  country: string | null;
}

export interface DogApiCoatDto {
  type: string | null;
  length: string | null;
  colors: string[];
}

export interface DogApiTraitsDto {
  energy: number;
  barking: number;
  drooling: number;
  grooming: number;
  shedding: number;
  temperament: string[];
  trainability: number;
  good_with_dogs: number;
  exercise_minutes: number;
  apartment_friendly: number;
  good_with_children: number;
  good_with_strangers: number;
}

export interface DogApiSourceDto {
  url: string;
  title: string;
}

export interface DogApiImageAttributionDto {
  author: string | null;
  license: string | null;
  license_url: string | null;
  source: string | null;
  source_url: string | null;
}

export interface DogApiImageDto {
  id: string;
  url: string;
  thumb: string;
  medium: string;
  large: string;
  attribution: DogApiImageAttributionDto;
}

export interface DogApiBreedAttributesDto {
  name: string;
  description: string;
  life: DogApiRangeDto | null;
  male_weight: DogApiRangeDto | null;
  female_weight: DogApiRangeDto | null;
  male_height: DogApiRangeDto | null;
  female_height: DogApiRangeDto | null;
  hypoallergenic: boolean;
  origin: DogApiOriginDto | null;
  coat: DogApiCoatDto | null;
  traits: DogApiTraitsDto | null;
  other_names: string[];
  recognized_by: string[];
  sources: DogApiSourceDto[];
  images: DogApiImageDto[];
}

export interface DogApiBreedDto {
  id: string;
  type: 'breed';
  attributes: DogApiBreedAttributesDto;
  relationships: {
    group: {
      data: {
        id: string;
        type: 'group';
      } | null;
    };
  };
}

export interface DogApiGroupDto {
  id: string;
  type: 'group';
  attributes: {
    name: string;
  };
  relationships: {
    breeds: {
      data: Array<{ id: string; type: 'breed' }>;
    };
  };
}

export interface DogApiPaginationMeta {
  current: number;
  next: number | null;
  last: number;
  records: number;
}

export interface DogApiPaginatedBreedsResponse {
  data: DogApiBreedDto[];
  meta: {
    pagination: DogApiPaginationMeta;
  };
}

export interface DogApiSingleBreedResponse {
  data: DogApiBreedDto;
}

export interface DogApiGroupsResponse {
  data: DogApiGroupDto[];
}
