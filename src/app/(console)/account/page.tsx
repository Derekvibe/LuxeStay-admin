import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Account';

export const metadata: Metadata = { title: 'Your account' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
