import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/BookingDetail';

export const metadata: Metadata = { title: 'Booking' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
