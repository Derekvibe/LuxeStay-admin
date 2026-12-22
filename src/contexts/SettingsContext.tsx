'use client';

import React, { createContext, useContext, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, setCurrency } from '@/lib/api';
import { applyBrand, applyFavicon } from '@/lib/brand';
import type { HotelSettings } from '@/lib/types';

const SettingsContext = createContext<{ settings: HotelSettings | null; refetch: () => void } | undefined>(undefined);

export const settingsQueryKey = ['settings'];

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data, refetch } = useQuery({
    queryKey: settingsQueryKey,
    staleTime: 5 * 60_000,
    queryFn: () => api<{ settings: HotelSettings }>('/api/settings').then((r) => r.settings),
  });

  useEffect(() => {
    if (!data) return;
    applyBrand(data.primaryColor, data.accentColor);
    // Until a branch is chosen, amounts use the first location's currency.
    if (data.branches?.[0]) setCurrency(data.branches[0].currency);
    applyFavicon(data.logoUrl);
  }, [data]);

  return (
    <SettingsContext.Provider value={{ settings: data ?? null, refetch: () => void refetch() }}>
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
