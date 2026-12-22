'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { BoardSummary, BoardUnit } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { RoomBoard, type RoomChange } from '@/components/RoomBoard';
import { staffMeKey, useStaff } from './context';

/** Reception and housekeeping: live room board; mark rooms clean or dirty. */
const StaffRooms = () => {
  const { onShift, has } = useStaff();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState(has('HOUSEKEEPING') ? 'dirty' : 'all');
  const { data, isLoading } = useQuery({
    queryKey: ['staff-rooms'],
    queryFn: () => api<{ units: BoardUnit[]; summary: BoardSummary }>('/api/staff/rooms'),
    refetchInterval: 30_000,
  });
  const update = useMutation({
    mutationFn: ({ id, housekeeping }: RoomChange) => api(`/api/staff/rooms/${id}`, { method: 'PATCH', ...json({ housekeeping }) }),
    onSuccess: (_d, v) => {
      if (v.housekeeping === 'CLEAN') toast({ title: 'Room marked clean' });
      void qc.invalidateQueries({ queryKey: ['staff-rooms'] });
      void qc.invalidateQueries({ queryKey: staffMeKey });
    },
    onError: (e) => toast({ title: 'Could not update the room', description: errorMessage(e), variant: 'destructive' }),
  });
  const reception = has('RECEPTION');
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Rooms</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        {has('HOUSEKEEPING') ? 'Rooms that need cleaning are shown first. Mark each one clean when you’re done.' : 'Live status of every room.'}
      </p>
      <RoomBoard
        units={data?.units}
        summary={data?.summary}
        isLoading={isLoading}
        filter={filter}
        onFilter={setFilter}
        onChange={onShift ? (c) => update.mutate(c) : undefined}
        busy={update.isPending}
        bookingHref={reception ? (id) => `/staff/desk/${id}` : undefined}
      />
    </>
  );
};

export default StaffRooms;
