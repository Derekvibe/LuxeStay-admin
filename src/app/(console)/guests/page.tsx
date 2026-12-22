import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Guests';

export const metadata: Metadata = { title: 'Guests' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
