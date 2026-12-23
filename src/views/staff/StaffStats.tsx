'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { Shift, StaffPerformance } from '@/lib/types';
import { hours } from '@/components/team/shared';
import { Pill } from '@/components/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useStaff } from './context';

function Tile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

/** A staff member's own numbers: the same ones their manager sees. */
const StaffStats = () => {
  const { has } = useStaff();
  const [days, setDays] = useState('7');
  const perf = useQuery({
    queryKey: ['staff-performance', days],
    queryFn: () => api<{ performance: StaffPerformance | null }>(`/api/staff/performance?days=${days}`).then((r) => r.performance),
  });
  const shifts = useQuery({
    queryKey: ['staff-shifts'],
    queryFn: () => api<{ shifts: Shift[] }>('/api/staff/shifts').then((r) => r.shifts),
  });
  const p = perf.data;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">My stats</h1>
          <p className="text-sm text-muted-foreground">Worked out from your shifts and what you did in the system. Your manager sees the same numbers.</p>
        </div>
        <Tabs value={days} onValueChange={setDays}>
          <TabsList>
            <TabsTrigger value="1">Today</TabsTrigger>
            <TabsTrigger value="7">7 days</TabsTrigger>
            <TabsTrigger value="30">30 days</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {perf.isLoading ? (
        <Skeleton className="h-32" />
      ) : p ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Time on shift" value={hours(p.minutesWorked)} hint={`${p.shifts} ${p.shifts === 1 ? 'shift' : 'shifts'}`} />
          {has('ROOM_SERVICE') && <Tile label="Orders delivered" value={p.ordersDelivered} hint={p.avgDeliveryMinutes !== null ? `avg ${p.avgDeliveryMinutes} min from order to door` : undefined} />}
          {has('KITCHEN') && <Tile label="Orders cooked" value={p.ordersPrepared} hint={p.avgPrepMinutes !== null ? `avg ${p.avgPrepMinutes} min to ready` : undefined} />}
          {has('RECEPTION') && <Tile label="Check-ins / check-outs" value={`${p.checkIns} / ${p.checkOuts}`} hint={`${p.paymentsTaken} payments taken`} />}
          {has('HOUSEKEEPING') && <Tile label="Rooms cleaned" value={p.roomsCleaned} />}
          {has('HOST') && <Tile label="Lounge parties seated" value={p.partiesSeated} hint={`${p.paymentsTaken} payments taken`} />}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No numbers yet.</p>
      )}

      <Card className="mt-6">
        <CardHeader><CardTitle className="text-base font-semibold">My shifts</CardTitle></CardHeader>
        <CardContent className="p-0">
          {shifts.data?.length ? (
            <ul className="divide-y">
              {shifts.data.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-6 py-2.5 text-sm">
                  <div>
                    <p className="tabular-nums">{formatDateTime(s.startedAt)}{s.endedAt ? ` – ${new Date(s.endedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}</p>
                    {s.endNote && <p className="text-xs text-muted-foreground">{s.endNote}</p>}
                  </div>
                  {s.open ? <Pill tone="good">On now · {hours(s.minutes)}</Pill> : <span className="tabular-nums text-muted-foreground">{hours(s.minutes)}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-6 pb-6 text-sm text-muted-foreground">No shifts yet. Press “Start shift” when you begin work.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
};

export default StaffStats;
