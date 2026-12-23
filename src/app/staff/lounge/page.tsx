import type { Metadata } from 'next';
import { Suspense } from 'react';

import { StaffLounge as View } from '@/views/staff/StaffLounge';

export const metadata: Metadata = { title: 'Lounge' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
