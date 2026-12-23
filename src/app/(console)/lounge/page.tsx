import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Lounge';

export const metadata: Metadata = { title: 'Lounge' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
