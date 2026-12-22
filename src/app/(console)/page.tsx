import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Dashboard';

export const metadata: Metadata = { title: 'Dashboard' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
