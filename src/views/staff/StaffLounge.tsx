'use client';

import { PageHeader } from '@/components/AdminLayout';
import { ReservationBoard } from '@/components/lounge/ReservationBoard';
import { ReservationDetailView } from '@/components/lounge/ReservationDetail';
import { useStaff } from './context';

/**
 * Hosts and reception: the day's lounge reservations, walk-ins, seating and
 * table bills. Waiters: the tables seated right now, to take orders.
 */
export function StaffLounge() {
  const { has, onShift } = useStaff();
  const host = has('HOST', 'RECEPTION');
  return (
    <>
      <PageHeader
        title={host ? 'Lounge' : 'Tables'}
        description={host ? 'Today’s reservations and walk-ins. Seat parties, take payments and close bills.' : 'Tables seated right now. Open one to take an order.'}
      />
      <ReservationBoard apiBase="/api/staff" detailPath={(id) => `/staff/lounge/${id}`} canAdd={host && onShift} waiterOnly={!host} />
    </>
  );
}

export function StaffReservation() {
  const { me } = useStaff();
  return <ReservationDetailView apiBase="/api/staff" backTo="/staff/lounge" backLabel="Lounge" branchSlug={me.branch.slug} />;
}
