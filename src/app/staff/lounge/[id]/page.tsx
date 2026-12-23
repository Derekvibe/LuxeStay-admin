import type { Metadata } from 'next';
import { Suspense } from 'react';

import { StaffReservation as View } from '@/views/staff/StaffLounge';

export const metadata: Metadata = { title: 'Reservation' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
