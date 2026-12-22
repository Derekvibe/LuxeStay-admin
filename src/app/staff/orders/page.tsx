import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/staff/StaffOrders';

export const metadata: Metadata = { title: 'Orders' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
