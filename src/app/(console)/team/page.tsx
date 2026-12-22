import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Team';

export const metadata: Metadata = { title: 'Team' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
