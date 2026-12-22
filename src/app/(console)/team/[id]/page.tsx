import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Person';

export const metadata: Metadata = { title: 'Team member' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
