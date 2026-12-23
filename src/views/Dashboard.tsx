'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  BellRing,
  ClipboardList,
  DoorClosed,
  DoorOpen,
  Sparkles,
  Users,
  Wrench,
  Wine,
} from 'lucide-react';
import { api, formatMoney } from '@/lib/api';
import { formatDate, formatTime } from '@/lib/format';
import { DUTY_LABELS, type Shift, type Stats } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useBranch } from '@/contexts/BranchContext';
import { PageHeader } from '@/components/AdminLayout';
import { RevenueChart } from '@/components/RevenueChart';
import { BookingStatusBadge, PaymentStateBadge } from '@/components/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

function Tile({
  label,
  value,
  hint,
  icon: Icon,
  to,
  alert,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: typeof BedDouble;
  to?: string;
  alert?: boolean;
}) {
  const body = (
    <Card className={cn('h-full transition-colors hover:border-primary/40', alert && 'border-amber-400 dark:border-amber-700')}>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <span className={cn('grid h-9 w-9 place-items-center rounded-md bg-muted text-muted-foreground', alert && 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200')}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </CardContent>
    </Card>
  );
  return to ? (
    <Link href={to} className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {body}
    </Link>
  ) : (
    body
  );
}

/** Who is working right now. */
function OnDutyCard() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-on-duty'],
    queryFn: () => api<{ shifts: Shift[] }>('/api/admin/team/on-duty').then((r) => r.shifts),
    refetchInterval: 60_000,
  });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base font-semibold">On duty now</CardTitle>
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link href="/team?tab=duty">
            Team <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-24" />
        ) : !data?.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nobody has started a shift yet.</p>
        ) : (
          <ul className="divide-y">
            {data.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Link href={`/team/${s.userId}`} className="font-medium hover:underline">
                    {s.user?.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {(s.duties ?? []).map((d) => DUTY_LABELS[d]).join(' · ') || s.jobTitle}
                  </p>
                </div>
                <p className={cn('shrink-0 text-xs tabular-nums', s.overdue ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                  since {formatTime(s.startedAt)}
                  {s.overdue && ' · very long shift'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const Dashboard = () => {
  const { user, isOwner } = useAuth();
  const { branch, allBranches } = useBranch();
  const { data, isLoading, error } = useQuery({
    queryKey: ['stats'],
    queryFn: () => api<Stats>('/api/admin/stats'),
    refetchInterval: 60_000,
  });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const where = allBranches ? 'across all branches' : branch ? `at ${branch.name}` : 'at the hotel';

  if (error) return <p className="text-destructive">Could not load the dashboard.</p>;

  return (
    <>
      <PageHeader title={`${greeting}, ${user?.name.split(' ')[0] ?? ''}`} description={`Here’s what’s happening ${where} today.`} />

      {isLoading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          {data.today.refundsDue > 0 && (
            <div
              className="mb-5 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
              role="status"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                <span className="font-semibold">
                  {data.today.refundsDue} paid {data.today.refundsDue === 1 ? 'payment is' : 'payments are'}
                </span>{' '}
                attached to cancelled bookings, orders or lounge reservations. Check whether a refund is due.{' '}
                <Link href="/bookings?status=CANCELLED" className="font-medium underline underline-offset-4">
                  Review cancelled bookings
                </Link>
              </p>
            </div>
          )}

          <section aria-label="Today" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Tile label="Arrivals today" value={data.today.arrivals} hint="Due to check in" icon={DoorOpen} to="/bookings?view=arrivals" />
            <Tile label="Departures today" value={data.today.departures} hint="Due to check out" icon={DoorClosed} to="/bookings?view=departures" />
            <Tile
              label="In house"
              value={data.today.inHouse}
              hint={`${data.today.occupancyRate}% of ${data.totals.sellableRooms} sellable rooms`}
              icon={BedDouble}
              to="/front-desk"
            />
            <Tile label="Staff on duty" value={data.today.staffOnDuty} hint={`${data.totals.staff} active staff`} icon={Users} to="/team?tab=duty" />
            <Tile label="Open orders" value={data.today.openOrders} hint="Room service and lounge tables" icon={ClipboardList} to="/orders" />
            <Tile
              label="Orders nobody has taken"
              value={data.today.orderAlerts}
              hint="Waiting too long for a waiter"
              icon={BellRing}
              to="/orders"
              alert={data.today.orderAlerts > 0}
            />
            <Tile label="Rooms to clean" value={data.today.dirtyRooms} icon={Sparkles} to="/front-desk?filter=dirty" />
            <Tile label="Out of service" value={data.today.outOfService} hint={`${data.totals.rooms} rooms in total`} icon={Wrench} to="/front-desk?filter=out" />
            <Tile
              label="Lounge reservations today"
              value={data.today.loungeReservations}
              hint={`${data.today.loungeGuests} ${data.today.loungeGuests === 1 ? 'guest' : 'guests'} expected · ${data.today.loungeSeated} tables seated now`}
              icon={Wine}
              to="/lounge?view=today"
            />
            <Tile
              label="Private hire requests"
              value={data.today.loungeRequests}
              hint="Waiting for a manager to approve"
              icon={Wine}
              to="/lounge?view=requests"
              alert={data.today.loungeRequests > 0}
            />
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            {isOwner && data.money ? <RevenueChart revenue={data.money} /> : <OnDutyCard />}
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">Bookings by status</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {(Object.entries(data.bookingsByStatus) as [keyof Stats['bookingsByStatus'], number][]).map(([status, count]) => (
                    <li key={status} className="flex items-center justify-between py-2.5">
                      <BookingStatusBadge status={status} />
                      <span className="font-medium tabular-nums">{count}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-muted-foreground">
                  {data.totals.guests} guests · {data.totals.bookings} bookings all time
                </p>
              </CardContent>
            </Card>
          </div>

          {isOwner && (
            <div className="mt-6">
              <OnDutyCard />
            </div>
          )}

          <Card className="mt-6">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base font-semibold">Latest bookings</CardTitle>
              <Button asChild variant="ghost" size="sm" className="gap-1.5">
                <Link href="/bookings">
                  All bookings <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">Guest</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Stay</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-6 text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentBookings.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="pl-6">
                        <Link href={`/bookings/${b.id}`} className="font-medium hover:underline">
                          {b.guest?.name ?? '—'}
                        </Link>
                        <p className="font-mono text-xs text-muted-foreground">{b.reference}</p>
                      </TableCell>
                      <TableCell>
                        {b.room?.name}
                        {b.roomNumber ? ` · ${b.roomNumber}` : ''}
                        {allBranches && b.branch && <p className="text-xs text-muted-foreground">{b.branch.name}</p>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(b.checkIn, { year: undefined })} – {formatDate(b.checkOut, { year: undefined })}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          <BookingStatusBadge status={b.status} />
                          {b.paymentState && b.status !== 'CANCELLED' && <PaymentStateBadge state={b.paymentState} />}
                        </div>
                      </TableCell>
                      <TableCell className="pr-6 text-right tabular-nums">{formatMoney(b.totalPrice, b.currency)}</TableCell>
                    </TableRow>
                  ))}
                  {!data.recentBookings.length && (
                    <TableRow>
                      <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                        No bookings yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
};

export default Dashboard;
