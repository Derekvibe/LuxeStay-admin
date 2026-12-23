'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DoorOpen, Plus, Search, Wine } from 'lucide-react';
import { api, formatMoney } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useSetSearchParams } from '@/lib/nav';
import type { Pagination, Reservation } from '@/lib/types';
import { ReservationStatusBadge, PaymentStateBadge } from '@/components/StatusBadge';
import { Pager } from '@/components/Pager';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { NewReservationDialog } from './NewReservationDialog';

const VIEWS = [
  { value: 'today', label: 'Today' },
  { value: 'requests', label: 'Requests' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'seated', label: 'Seated now' },
  { value: 'all', label: 'All' },
] as const;

/**
 * The lounge reservation list for the console and for hosts. Waiters (who
 * only see seated tables) get `waiterOnly`: cards of tables to take orders at.
 */
export function ReservationBoard({
  apiBase,
  detailPath,
  canAdd,
  waiterOnly = false,
  showBranch = false,
}: {
  apiBase: string;
  detailPath: (id: string) => string;
  canAdd: boolean;
  waiterOnly?: boolean;
  showBranch?: boolean;
}) {
  const params = useSearchParams();
  const setParams = useSetSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const view = waiterOnly ? 'seated' : (params.get('view') ?? 'today');
  const date = params.get('date') ?? '';
  const page = Number(params.get('page') ?? 1);
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [adding, setAdding] = useState<null | 'walk-in' | 'booking'>(null);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };

  const qs = new URLSearchParams({ view, page: String(page), pageSize: '25' });
  if (date && !waiterOnly) qs.set('date', date);
  if (params.get('search')) qs.set('search', params.get('search')!);

  const { data, isLoading } = useQuery({
    queryKey: ['reservations', apiBase, qs.toString()],
    queryFn: () => api<{ reservations: Reservation[]; pagination: Pagination }>(`${apiBase}/reservations?${qs}`),
    refetchInterval: 20_000,
  });
  const rows = data?.reservations ?? [];

  if (waiterOnly) {
    return (
      <>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>
        ) : rows.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => (
              <Link key={r.id} href={detailPath(r.id)}>
                <Card className="transition-colors hover:border-primary">
                  <CardContent className="space-y-1 p-4">
                    <p className="flex items-center gap-2 text-lg font-semibold"><Wine className="h-4 w-4 text-muted-foreground" aria-hidden />Table {r.tableLabel ?? '—'}</p>
                    <p className="text-sm">{r.guestName} · {r.partySize} {r.partySize === 1 ? 'person' : 'people'}</p>
                    <p className="text-xs text-muted-foreground">{r.space?.name} · since {r.time} · {r.orders?.length ?? 0} {r.orders?.length === 1 ? 'order' : 'orders'}</p>
                    {r.notes && <p className="text-xs text-amber-700 dark:text-amber-400">“{r.notes}”</p>}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card><CardContent className="py-14 text-center text-sm text-muted-foreground">No tables are seated right now.</CardContent></Card>
        )}
      </>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={date ? 'date' : view} onValueChange={(v) => update({ view: v, date: null })}>
          <TabsList className="flex-wrap">
            {VIEWS.map((v) => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input type="date" value={date} onChange={(e) => update({ date: e.target.value || null })} className="sm:w-44" aria-label="Show one day" />
          <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); update({ search: search.trim() || null }); }}>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, phone, reference, table" className="pl-9 sm:w-64" aria-label="Search reservations" />
          </form>
          {canAdd && (
            <>
              <Button variant="outline" className="gap-2" onClick={() => setAdding('booking')}><Plus className="h-4 w-4" />Booking</Button>
              <Button className="gap-2" onClick={() => setAdding('walk-in')}><DoorOpen className="h-4 w-4" />Walk-in</Button>
            </>
          )}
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
                <TableHead>When</TableHead>
                <TableHead>Where</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-5 text-right">To pay</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(detailPath(r.id))}>
                  <TableCell className="pl-5">
                    <Link href={detailPath(r.id)} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{r.guestName}</Link>
                    <p className="text-xs text-muted-foreground"><span className="font-mono">{r.reference}</span>{r.occasion ? ` · ${r.occasion}` : ''}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {r.date ? formatDate(r.date, { year: undefined }) : ''} · {r.time}
                    <p className="text-xs text-muted-foreground">{r.partySize} {r.partySize === 1 ? 'person' : 'people'}</p>
                  </TableCell>
                  <TableCell>
                    <p>{r.space?.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.tableLabel ? `Table ${r.tableLabel}` : r.space?.kind === 'PRIVATE' ? 'Private hire' : 'No table yet'}
                      {showBranch && r.branch ? ` · ${r.branch.name}` : ''}
                    </p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      <ReservationStatusBadge status={r.status} />
                      {r.paymentState && !['NONE', 'UNPAID'].includes(r.paymentState) && <PaymentStateBadge state={r.paymentState} />}
                    </div>
                  </TableCell>
                  <TableCell className="pr-5 text-right tabular-nums">
                    {r.bill && r.currency ? formatMoney(r.status === 'PENDING_PAYMENT' ? r.bill.upfrontDue : r.bill.balance, r.currency) : '—'}
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow><TableCell colSpan={5} className="py-14 text-center text-muted-foreground">No reservations here.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
        <Pager pagination={data?.pagination} onPage={(p) => update({ page: String(p) })} />
      </Card>

      {canAdd && (
        <NewReservationDialog
          key={adding ?? 'closed'}
          apiBase={apiBase}
          walkIn={adding === 'walk-in'}
          open={!!adding}
          onOpenChange={(o) => { if (!o) setAdding(null); }}
          onCreated={(r) => {
            qc.invalidateQueries({ queryKey: ['reservations'] });
            router.push(detailPath(r.id));
          }}
        />
      )}
    </>
  );
}
