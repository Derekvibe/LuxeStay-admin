import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/LoungeSpaces';

export const metadata: Metadata = { title: 'Lounge spaces' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
