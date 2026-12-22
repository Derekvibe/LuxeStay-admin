/** The hotel's public brand, fetched on the console's server for its title and colours. */
import 'server-only';
import { cache } from 'react';

const API = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

export const getBrand = cache(async () => {
  try {
    const res = await fetch(`${API}/api/settings`, { headers: { 'X-Client-App': 'admin' }, next: { revalidate: 60 } });
    if (!res.ok) return null;
    const data = (await res.json()) as { settings: { name: string; logoUrl: string | null; primaryColor: string; accentColor: string } };
    return data.settings;
  } catch {
    return null;
  }
});
