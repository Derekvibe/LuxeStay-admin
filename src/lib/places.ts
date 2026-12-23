'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Country } from './types';

/** The lists only change with a new release of the API. */
const forever = { staleTime: Infinity, gcTime: Infinity } as const;

export function useCountries() {
  return useQuery({
    queryKey: ['places', 'countries'],
    ...forever,
    queryFn: () => api<{ countries: Country[] }>('/api/places/countries').then((r) => r.countries),
  });
}

/** States of a country we have a list for (empty otherwise). */
export function useStates(country: Country | undefined) {
  return useQuery({
    queryKey: ['places', 'states', country?.code],
    enabled: !!country?.hasStates,
    ...forever,
    queryFn: () =>
      api<{ states: { name: string; capital: string | null }[] }>(`/api/places/countries/${country!.code}/states`).then((r) => r.states),
  });
}

/** Cities of a listed state, capital first. */
export function useCities(country: Country | undefined, state: string) {
  return useQuery({
    queryKey: ['places', 'cities', country?.code, state],
    enabled: !!country?.hasStates && !!state,
    ...forever,
    queryFn: () =>
      api<{ cities: { name: string; capital: boolean }[] }>(
        `/api/places/countries/${country!.code}/cities?state=${encodeURIComponent(state)}`,
      ).then((r) => r.cities),
  });
}
