import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/FrontDesk';

export const metadata: Metadata = { title: 'Front desk' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
