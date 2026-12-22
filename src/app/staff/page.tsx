import type { Metadata } from 'next';
import { Suspense } from 'react';

import { StaffHome as View } from '@/views/staff/StaffLayout';

export const metadata: Metadata = { title: 'Staff' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
