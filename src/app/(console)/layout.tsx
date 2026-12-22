import type { ReactNode } from 'react';
import { AdminLayout } from '@/components/AdminLayout';

/** Owner and managers only (staff are sent to /staff). */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}
