import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/staff/StaffRooms';

export const metadata: Metadata = { title: 'Rooms' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
