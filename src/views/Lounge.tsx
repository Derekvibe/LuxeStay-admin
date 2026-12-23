'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useBranch } from '@/contexts/BranchContext';
import { PageHeader } from '@/components/AdminLayout';
import { ReservationBoard } from '@/components/lounge/ReservationBoard';
import { ReservationDetailView } from '@/components/lounge/ReservationDetail';

/** Console: every lounge reservation at the branch (or all branches, for the owner). */
const Lounge = () => {
  const { allBranches } = useBranch();
  const { isManagement } = useAuth();
  return (
    <>
      <PageHeader
        title="Lounge"
        description="Table bookings, private hire requests and walk-ins. Seat parties, take orders at the table and settle the bill."
      />
      <ReservationBoard apiBase="/api/admin" detailPath={(id) => `/lounge/${id}`} canAdd={isManagement} showBranch={allBranches} />
    </>
  );
};

export const LoungeReservation = () => <ReservationDetailView apiBase="/api/admin" backTo="/lounge" backLabel="Lounge" />;

export default Lounge;
