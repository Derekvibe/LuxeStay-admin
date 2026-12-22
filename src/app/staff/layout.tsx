import type { ReactNode } from 'react';
import { StaffLayout } from '@/views/staff/StaffLayout';

/** Staff dashboard: their branch, their duties, clock in and out. */
export default function Layout({ children }: { children: ReactNode }) {
  return <StaffLayout>{children}</StaffLayout>;
}
