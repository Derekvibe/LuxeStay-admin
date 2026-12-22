'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSetSearchParams } from '@/lib/nav';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api, formatMoney } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Booking, BookingStatus, Pagination } from '@/lib/types';
import { PageHeader } from '@/components/AdminLayout';
import { useBranch } from '@/contexts/BranchContext';
import { BookingStatusBadge, PaymentStateBadge } from '@/components/StatusBadge';
import { Pager } from '@/components/Pager';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const VIEWS = [
  { value: 'arrivals', label: 'Arrivals' },
  { value: 'in_house', label: 'In house' },
  { value: 'departures', label: 'Departures' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'all', label: 'All' },
] as const;

const STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'];

const Bookings = () => {
  const params = useSearchParams();
  const setParams = useSetSearchParams();
  const router = useRouter();
  const navigate = (href: string) => router.push(href);
  const { allBranches } = useBranch();
  const view = params.get('view') ?? (params.get('status') ? 'all' : 'arrivals');
  const status = params.get('status') ?? 'any';
  const page = Number(params.get('page') ?? 1);
  const [search, setSearch] = useState(params.get('search') ?? '');

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };

  const qs = new URLSearchParams({ view, page: String(page), pageSize: '20' });
  if (status !== 'any') qs.set('status', status);
  if (params.get('search')) qs.set('search', params.get('search')!);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-bookings', qs.toString()],
    queryFn: () => api<{ bookings: Booking[]; pagination: Pagination }>(`/api/admin/bookings?${qs}`),
    refetchInterval: 30_000,
  });

  return (
    <>
      <PageHeader title="Bookings" description="Find a reservation, check guests in and out, and take payments." />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={view} onValueChange={(v) => update({ view: v })}>
          <TabsList className="flex-wrap">{VIEWS.map((v) => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}</TabsList>
        </Tabs>
        <div className="flex flex-col gap-2 sm:flex-row">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ search: search.trim() || null });
            }}
            className="relative"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Reference, guest, room no." className="pl-9 sm:w-72" aria-label="Search bookings" />
          </form>
          <Select value={status} onValueChange={(v) => update({ status: v === 'any' ? null : v })}>
            <SelectTrigger className="sm:w-44" aria-label="Filter by status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any status</SelectItem>
              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Guest</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Stay</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="pr-5 text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.bookings.map((b) => (
                <TableRow key={b.id} className="cursor-pointer" onClick={() => navigate(`/bookings/${b.id}`)}>
                  <TableCell className="pl-5">
                    <Link href={`/bookings/${b.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{b.guest?.name ?? '—'}</Link>
                    <p className="font-mono text-xs text-muted-foreground">{b.reference}</p>
                  </TableCell>
                  <TableCell>
                    <p>{b.room?.name}</p>
                    <p className="text-xs text-muted-foreground">{b.roomNumber ? `Room ${b.roomNumber}` : 'Not assigned'}{allBranches && b.branch ? ` · ${b.branch.name}` : ''}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(b.checkIn, { year: undefined })} – {formatDate(b.checkOut, { year: undefined })}
                    <p className="text-xs text-muted-foreground">{b.nights}n · {b.guests} {b.guests === 1 ? 'guest' : 'guests'}</p>
                  </TableCell>
                  <TableCell><div className="flex flex-wrap gap-1.5"><BookingStatusBadge status={b.status} />{b.paymentState && b.status !== 'CANCELLED' && <PaymentStateBadge state={b.paymentState} />}</div></TableCell>
                  <TableCell className="text-right tabular-nums">{b.folio ? formatMoney(b.folio.balance, b.currency) : '—'}</TableCell>
                  <TableCell className="pr-5 text-right tabular-nums">{formatMoney(b.folio?.charges ?? b.totalPrice, b.currency)}</TableCell>
                </TableRow>
              ))}
              {!data?.bookings.length && (
                <TableRow><TableCell colSpan={6} className="py-14 text-center text-muted-foreground">No bookings in this view.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
        <Pager pagination={data?.pagination} onPage={(p) => update({ page: String(p) })} />
      </Card>
    </>
  );
};

export default Bookings;
