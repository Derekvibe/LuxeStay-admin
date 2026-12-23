'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, formatMoney, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import type { Order, OrderStatus, Pagination, Shift } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/AdminLayout';
import { OrderStatusBadge } from '@/components/StatusBadge';
import { CancelOrderDialog, OrderTicket, orderPlace } from '@/components/OrderTicket';
import { Pager } from '@/components/Pager';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

const COLUMNS: { status: OrderStatus; title: string; next?: { status: OrderStatus; label: string } }[] = [
  { status: 'RECEIVED', title: 'New', next: { status: 'PREPARING', label: 'Start preparing' } },
  { status: 'PREPARING', title: 'Preparing', next: { status: 'READY', label: 'Ready for pickup' } },
  { status: 'READY', title: 'Ready for pickup', next: { status: 'ON_THE_WAY', label: 'Picked up' } },
  { status: 'ON_THE_WAY', title: 'On the way', next: { status: 'DELIVERED', label: 'Delivered' } },
];

const Orders = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<Order | null>(null);

  const active = useQuery({
    queryKey: ['admin-orders', 'active'],
    queryFn: () => api<{ orders: Order[] }>('/api/admin/orders?view=active&pageSize=100'),
    refetchInterval: 15_000,
  });
  const history = useQuery({
    queryKey: ['admin-orders', 'all', page],
    queryFn: () => api<{ orders: Order[]; pagination: Pagination }>(`/api/admin/orders?view=all&page=${page}&pageSize=25`),
  });
  // Waiters on shift, for "Assign to…".
  const onDuty = useQuery({
    queryKey: ['admin-on-duty'],
    queryFn: () => api<{ shifts: Shift[] }>('/api/admin/team/on-duty').then((r) => r.shifts),
    refetchInterval: 60_000,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-orders'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
  };
  const fail = (title: string) => (err: unknown) => toast({ title, description: errorMessage(err), variant: 'destructive' });

  const setStatus = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: OrderStatus; reason?: string }) =>
      api(`/api/admin/orders/${id}/status`, { method: 'PATCH', ...json({ status, reason }) }),
    onSuccess: () => {
      setCancelling(null);
      refresh();
    },
    onError: fail('Could not update order'),
  });
  const assign = useMutation({
    mutationFn: ({ id, staffId }: { id: string; staffId: string | null }) => api(`/api/admin/orders/${id}/assign`, { method: 'POST', ...json({ staffId }) }),
    onSuccess: (_d, v) => {
      toast({ title: v.staffId ? 'Order assigned' : 'Order handed back to the team' });
      refresh();
    },
    onError: fail('Could not assign order'),
  });

  const orders = active.data?.orders ?? [];
  const busy = setStatus.isPending || assign.isPending;
  const waiters = (branchId: string) => (onDuty.data ?? []).filter((s) => s.branchId === branchId && s.duties?.includes('ROOM_SERVICE'));
  const alerts = orders.filter((o) => o.alert).length;

  return (
    <>
      <PageHeader
        title="Orders"
        description={
          alerts
            ? `${alerts} ${alerts === 1 ? 'order has' : 'orders have'} waited too long without a waiter. Assign ${alerts === 1 ? 'it' : 'them'} to someone on shift.`
            : 'Orders appear automatically. Kitchen and waiters move them along from their own dashboards; you can step in at any time.'
        }
      />
      <Tabs defaultValue="board">
        <TabsList className="mb-5">
          <TabsTrigger value="board">Live board ({orders.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="board">
          {active.isLoading ? (
            <div className="grid gap-4 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-64" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
              {COLUMNS.map((col) => {
                const list = orders.filter((o) => o.status === col.status);
                return (
                  <section key={col.status} aria-label={col.title} className="rounded-xl bg-muted/60 p-3">
                    <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">
                      {col.title}
                      <span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums">{list.length}</span>
                    </h2>
                    <div className="space-y-3">
                      {list.map((o) => {
                        const team = waiters(o.branchId);
                        return (
                          <OrderTicket key={o.id} order={o}>
                            {col.next && (
                              <Button size="sm" className="flex-1" disabled={busy} onClick={() => setStatus.mutate({ id: o.id, status: col.next!.status })}>
                                {col.next.label}
                              </Button>
                            )}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button size="sm" variant="outline" disabled={busy}>
                                  {o.claimedBy ? 'Reassign' : 'Assign'}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Waiters on shift</DropdownMenuLabel>
                                {team.length ? (
                                  team.map((s) => (
                                    <DropdownMenuItem key={s.userId} disabled={o.claimedBy?.id === s.userId} onSelect={() => assign.mutate({ id: o.id, staffId: s.userId })}>
                                      {s.user?.name}
                                    </DropdownMenuItem>
                                  ))
                                ) : (
                                  <DropdownMenuItem disabled>Nobody with room service is on shift</DropdownMenuItem>
                                )}
                                {o.claimedBy && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onSelect={() => assign.mutate({ id: o.id, staffId: null })}>Unassign</DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                            {col.status !== 'ON_THE_WAY' && (
                              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => setCancelling(o)}>
                                Cancel
                              </Button>
                            )}
                          </OrderTicket>
                        );
                      })}
                      {!list.length && <p className="px-1 py-6 text-center text-sm text-muted-foreground">Nothing here</p>}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Order</TableHead>
                  <TableHead>Room / guest</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Handled by</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.data?.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="pl-5">
                      <p className="font-mono text-xs">{o.reference}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</p>
                    </TableCell>
                    <TableCell>
                      <p>{orderPlace(o)}</p>
                      <Link
                        href={o.destination === 'TABLE' ? `/lounge/${o.reservationId}` : `/bookings/${o.bookingId}`}
                        className="text-xs text-muted-foreground hover:underline"
                      >
                        {o.guest?.name}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {o.preparedBy && <p>Kitchen: {o.preparedBy.name}</p>}
                      {o.claimedBy && <p>Waiter: {o.claimedBy.name}</p>}
                      {!o.preparedBy && !o.claimedBy && '—'}
                    </TableCell>
                    <TableCell>
                      <OrderStatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="pr-5 text-right tabular-nums">{formatMoney(o.total, o.currency)}</TableCell>
                  </TableRow>
                ))}
                {!history.isLoading && !history.data?.orders.length && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                      No orders yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <Pager pagination={history.data?.pagination} onPage={setPage} />
          </Card>
        </TabsContent>
      </Tabs>
      <CancelOrderDialog
        order={cancelling}
        busy={setStatus.isPending}
        onClose={() => setCancelling(null)}
        onConfirm={(reason) => cancelling && setStatus.mutate({ id: cancelling.id, status: 'CANCELLED', reason })}
      />
    </>
  );
};

export default Orders;
