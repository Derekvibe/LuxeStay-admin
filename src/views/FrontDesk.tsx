'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSetSearchParams } from '@/lib/nav';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { BoardSummary, BoardUnit } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { NeedsBranch, PageHeader } from '@/components/AdminLayout';
import { RoomBoard, type RoomChange } from '@/components/RoomBoard';
import { Button } from '@/components/ui/button';

function Board() {
  const params = useSearchParams();
  const setParams = useSetSearchParams();
  const filter = params.get('filter') ?? 'all';
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['board'],
    queryFn: () => api<{ units: BoardUnit[]; summary: BoardSummary }>('/api/admin/board'),
    refetchInterval: 30_000,
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }: RoomChange) => api(`/api/admin/units/${id}`, { method: 'PATCH', ...json(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['board'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (err) => toast({ title: 'Could not update room', description: errorMessage(err), variant: 'destructive' }),
  });
  const s = data?.summary;
  return (
    <>
      <PageHeader
        title="Front desk"
        description="Live room status. Check guests in from their booking; housekeeping marks rooms clean from their own dashboard."
        actions={
          <Button asChild>
            <Link href="/bookings?view=arrivals">Today’s arrivals{s ? ` (${s.awaitingCheckIn})` : ''}</Link>
          </Button>
        }
      />
      <RoomBoard
        units={data?.units}
        summary={s}
        isLoading={isLoading}
        filter={filter}
        onFilter={(f) => setParams(f === 'all' ? {} : { filter: f })}
        onChange={(c) => update.mutate(c)}
        busy={update.isPending}
        canTakeOutOfService
        bookingHref={(id) => `/bookings/${id}`}
      />
    </>
  );
}

const FrontDesk = () => (
  <NeedsBranch what="room board">
    <Board />
  </NeedsBranch>
);

export default FrontDesk;
