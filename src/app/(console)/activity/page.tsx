import type { Metadata } from 'next';
import { Suspense } from 'react';

import View from '@/views/AuditLog';

export const metadata: Metadata = { title: 'Activity log' };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
