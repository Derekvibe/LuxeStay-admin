import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/Login';

export const metadata: Metadata = { title: 'Sign in' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
