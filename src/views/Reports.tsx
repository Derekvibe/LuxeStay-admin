'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, formatMoney } from '@/lib/api';
import type { BranchReport, MonthlyRevenue } from '@/lib/types';
import { PageHeader } from '@/components/AdminLayout';
import { RevenueChart } from '@/components/RevenueChart';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
];

/** Owner only: money and performance for every branch. */
const Reports = () => {
  const [days, setDays] = useState('30');
  const { data, isLoading } = useQuery({
    queryKey: ['admin-reports', days],
    queryFn: () => api<{ days: number; branches: BranchReport[]; revenue: MonthlyRevenue[] }>(`/api/admin/reports/overview?days=${days}`),
  });

  return (
    <>
      <PageHeader
        title="Reports"
        description="Money and occupancy by branch. Only you can see this page. Amounts are in each branch’s own currency."
        actions={
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger className="w-44" aria-label="Period"><SelectValue /></SelectTrigger>
            <SelectContent>{PERIODS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
          </Select>
        }
      />
      {isLoading || !data ? (
        <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-72" /></div>
      ) : (
        <div className="space-y-6">
          <Card className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Branch</TableHead>
                  <TableHead className="text-right">Occupancy now</TableHead>
                  <TableHead className="text-right">Bookings</TableHead>
                  <TableHead className="text-right">Nights sold</TableHead>
                  <TableHead className="text-right">Avg. nightly rate</TableHead>
                  <TableHead className="text-right">Rooms collected</TableHead>
                  <TableHead className="text-right">Dining collected</TableHead>
                  <TableHead className="text-right">Total collected</TableHead>
                  <TableHead className="text-right">Refunded</TableHead>
                  <TableHead className="text-right">Orders delivered</TableHead>
                  <TableHead className="text-right">Lounge guests</TableHead>
                  <TableHead className="pr-5 text-right">Staff on duty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.branches.map((r) => {
                  const m = (v: number) => formatMoney(v, r.branch.currency);
                  return (
                    <TableRow key={r.branch.id}>
                      <TableCell className="pl-5">
                        <p className="font-medium">{r.branch.name}</p>
                        <p className="text-xs text-muted-foreground">{r.branch.city ?? ''}{r.branch.isActive ? '' : ' · closed'}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.occupancyRate}%<p className="text-xs text-muted-foreground">{r.inHouse} / {r.rooms}</p></TableCell>
                      <TableCell className="text-right tabular-nums">{r.bookings}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.nightsSold}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.averageNightlyRate ? m(r.averageNightlyRate) : '—'}</TableCell>
                      <TableCell className="text-right tabular-nums">{m(r.collected.rooms)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m(r.collected.dining)}
                        {r.collected.lounge > 0 && <p className="text-xs text-muted-foreground">{m(r.collected.lounge)} lounge</p>}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{m(r.collected.total)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m(r.refunded)}
                        {r.refundsDue > 0 && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{r.refundsDue} to check</p>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.ordersDelivered}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.lounge.guests}
                        <p className="text-xs text-muted-foreground">{r.lounge.reservations} bookings{r.lounge.noShows ? ` · ${r.lounge.noShows} no-shows` : ''}</p>
                      </TableCell>
                      <TableCell className="pr-5 text-right tabular-nums">{r.staffOnDuty} / {r.staff}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
          <RevenueChart revenue={data.revenue} title="Payments collected" />
        </div>
      )}
    </>
  );
};

export default Reports;
