import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Emails';

export const metadata: Metadata = { title: 'Email log' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
