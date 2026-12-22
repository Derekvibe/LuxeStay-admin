import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/ChangePassword';

export const metadata: Metadata = { title: 'Choose your password' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
