import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Orders';

export const metadata: Metadata = { title: 'Room service' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
