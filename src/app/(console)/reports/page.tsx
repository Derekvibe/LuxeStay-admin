import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OwnerOnly } from '@/components/AdminLayout';
import View from '@/views/Reports';

export const metadata: Metadata = { title: 'Reports' };

export default function Page() {
  return (
    <Suspense>
      <OwnerOnly><View /></OwnerOnly>
    </Suspense>
  );
}
