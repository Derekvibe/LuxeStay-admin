import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Branches';

export const metadata: Metadata = { title: 'Branches' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
