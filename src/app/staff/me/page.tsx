import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/staff/StaffStats';

export const metadata: Metadata = { title: 'My stats' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
