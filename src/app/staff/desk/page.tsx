import type { Metadata } from 'next';
import { Suspense } from 'react';

import { StaffDesk as View } from '@/views/staff/StaffDesk';

export const metadata: Metadata = { title: 'Front desk' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
