import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OwnerOnly } from '@/components/AdminLayout';
import View from '@/views/Settings';

export const metadata: Metadata = { title: 'Brand & payments' };

export default function Page() {
  return (
    <Suspense>
      <OwnerOnly><View /></OwnerOnly>
    </Suspense>
  );
}
