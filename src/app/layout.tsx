import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import '@fontsource/playfair-display/500.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import './globals.css';
import { Providers } from './providers';
import { themeScript } from '@/contexts/ThemeContext';
import { buildThemeCss } from '@/lib/brand';
import { getBrand } from '@/lib/server';

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();
  const name = brand?.name ?? 'Hotel';
  return {
    title: { default: `${name} · Console`, template: `%s · ${name} Console` },
    // The console is private: keep it out of search engines.
    robots: { index: false, follow: false },
    icons: brand?.logoUrl ? { icon: brand.logoUrl } : undefined,
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const brand = await getBrand();
  const brandCss = brand ? buildThemeCss(brand.primaryColor, brand.accentColor) : null;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {brandCss && <style id="hotel-brand-theme" dangerouslySetInnerHTML={{ __html: brandCss }} />}
      </head>
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
