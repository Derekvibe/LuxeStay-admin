import type { Metadata } from 'next';
import { Suspense } from 'react';

import { StaffBooking as View } from '@/views/staff/StaffDesk';

export const metadata: Metadata = { title: 'Booking' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
