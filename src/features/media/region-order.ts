import { countryName } from '@/api/links-api';

/** The countries to offer, the current one first, then by name. */
export const orderRegions = (regions: string[], current: string): string[] => {
  const rest = regions.filter((code) => code !== current).sort((a, b) => countryName(a).localeCompare(countryName(b)));

  return [current, ...rest];
};
