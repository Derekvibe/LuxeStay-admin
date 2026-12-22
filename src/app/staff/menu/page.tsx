import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/staff/StaffMenu';

export const metadata: Metadata = { title: 'Menu' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
