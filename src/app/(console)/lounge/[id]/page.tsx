import type { Metadata } from 'next';
import { Suspense } from 'react';

import { LoungeReservation as View } from '@/views/Lounge';

export const metadata: Metadata = { title: 'Reservation' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
