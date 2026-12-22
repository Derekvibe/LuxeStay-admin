'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { askForNotifications, chime, flashTitle, notificationsSupported, notify } from '@/lib/alerts';
import type { Order, OrderStatus } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { CancelOrderDialog, OrderTicket } from '@/components/OrderTicket';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { staffMeKey, useStaff } from './context';

const COLUMNS: { status: OrderStatus; title: string }[] = [
  { status: 'RECEIVED', title: 'New' },
  { status: 'PREPARING', title: 'Preparing' },
  { status: 'READY', title: 'Ready for pickup' },
  { status: 'ON_THE_WAY', title: 'On the way' },
];
const CLAIMABLE: OrderStatus[] = ['RECEIVED', 'PREPARING', 'READY'];

type Action = { kind: 'claim' | 'release' } | { kind: 'status'; status: OrderStatus; reason?: string };

const StaffOrders = () => {
  const { me, onShift, has } = useStaff();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [mineOnly, setMineOnly] = useState(false);
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'denied'));

  const { data: orders, isLoading } = useQuery({
    queryKey: ['staff-orders', 'active'],
    queryFn: () => api<{ orders: Order[] }>('/api/staff/orders?view=active').then((r) => r.orders),
    refetchInterval: 10_000,
    refetchIntervalInBackground: true,
  });
  const done = useQuery({
    queryKey: ['staff-orders', 'done'],
    queryFn: () => api<{ orders: Order[] }>('/api/staff/orders?view=done').then((r) => r.orders),
  });

  // Alert on orders that weren't there on the previous poll.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!orders) return;
    const ids = new Set(orders.map((o) => o.id));
    if (seen.current && onShift) {
      const fresh = orders.filter((o) => !seen.current!.has(o.id) && o.status === 'RECEIVED');
      if (fresh.length) {
        chime();
        flashTitle(`🔔 ${fresh.length} new order${fresh.length > 1 ? 's' : ''}`);
        notify('New room-service order', fresh.map((o) => `Room ${o.roomNumber ?? '—'}: ${o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}`).join('\n'));
      }
    }
    seen.current = ids;
  }, [orders, onShift]);

  const act = useMutation({
    mutationFn: ({ order, action }: { order: Order; action: Action }) =>
      action.kind === 'status'
        ? api(`/api/staff/orders/${order.id}/status`, { method: 'PATCH', ...json({ status: action.status, reason: action.reason }) })
        : api(`/api/staff/orders/${order.id}/${action.kind}`, { method: 'POST', ...json({}) }),
    onSuccess: (_d, { action }) => {
      if (action.kind === 'claim') toast({ title: 'It’s yours', description: 'Pick it up when the kitchen marks it ready.' });
      if (action.kind === 'status' && action.status === 'DELIVERED') toast({ title: 'Delivered. Nice work.' });
      setCancelling(null);
      void qc.invalidateQueries({ queryKey: ['staff-orders'] });
      void qc.invalidateQueries({ queryKey: staffMeKey });
    },
    onError: (e) => {
      toast({ title: 'Could not update the order', description: errorMessage(e), variant: 'destructive' });
      void qc.invalidateQueries({ queryKey: ['staff-orders'] });
    },
  });
  const run = (order: Order, action: Action) => act.mutate({ order, action });
  const busy = act.isPending || !onShift;

  const waiter = has('ROOM_SERVICE');
  const kitchen = has('KITCHEN');
  const reception = has('RECEPTION');
  const list = (orders ?? []).filter((o) => !mineOnly || o.mine);
  const columns = COLUMNS.filter((c) => (kitchen && !waiter && !reception ? c.status !== 'ON_THE_WAY' : true));
  const mineCount = (orders ?? []).filter((o) => o.mine).length;
  const alerts = (orders ?? []).filter((o) => o.alert).length;

  const actionsFor = (o: Order) => {
    const buttons: React.ReactNode[] = [];
    if (kitchen && o.status === 'RECEIVED')
      buttons.push(<Button key="prep" size="sm" className="flex-1" disabled={busy} onClick={() => run(o, { kind: 'status', status: 'PREPARING' })}>Start preparing</Button>);
    if (kitchen && o.status === 'PREPARING')
      buttons.push(<Button key="ready" size="sm" className="flex-1" disabled={busy} onClick={() => run(o, { kind: 'status', status: 'READY' })}>Ready for pickup</Button>);
    if (waiter) {
      if (!o.claimedBy && CLAIMABLE.includes(o.status))
        buttons.push(<Button key="claim" size="sm" variant={o.status === 'READY' ? 'default' : 'secondary'} className="flex-1" disabled={busy} onClick={() => run(o, { kind: 'claim' })}>I’ll take it</Button>);
      if (o.status === 'READY' && (o.mine || !o.claimedBy))
        buttons.push(<Button key="pick" size="sm" className="flex-1" disabled={busy} onClick={() => run(o, { kind: 'status', status: 'ON_THE_WAY' })}>Picked up</Button>);
      if (o.mine && o.status === 'ON_THE_WAY')
        buttons.push(<Button key="deliver" size="sm" className="flex-1" disabled={busy} onClick={() => run(o, { kind: 'status', status: 'DELIVERED' })}>Delivered</Button>);
      if (o.mine && CLAIMABLE.includes(o.status))
        buttons.push(<Button key="release" size="sm" variant="ghost" disabled={busy} onClick={() => run(o, { kind: 'release' })}>Hand back</Button>);
    }
    const canCancel = (reception && CLAIMABLE.includes(o.status)) || (kitchen && ['RECEIVED', 'PREPARING'].includes(o.status));
    if (canCancel)
      buttons.push(<Button key="cancel" size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => setCancelling(o)}>Cancel</Button>);
    return buttons;
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Room-service orders</h1>
          <p className="text-sm text-muted-foreground">
            {alerts ? `${alerts} ${alerts === 1 ? 'order is' : 'orders are'} waiting for someone to take ${alerts === 1 ? 'it' : 'them'}. ` : ''}
            Updates every few seconds.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {waiter && (
            <Button variant={mineOnly ? 'default' : 'outline'} size="sm" aria-pressed={mineOnly} onClick={() => setMineOnly((v) => !v)}>
              My orders ({mineCount})
            </Button>
          )}
          {notificationsSupported() && permission !== 'granted' && (
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              disabled={permission === 'denied'}
              title={permission === 'denied' ? 'Notifications are blocked in your browser settings' : undefined}
              onClick={() => void askForNotifications().then(() => setPermission(Notification.permission))}
            >
              {permission === 'denied' ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              {permission === 'denied' ? 'Notifications blocked' : 'Turn on alerts'}
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="board">
        <TabsList className="mb-4">
          <TabsTrigger value="board">Live ({orders?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="done">Done today ({done.data?.length ?? 0})</TabsTrigger>
        </TabsList>
        <TabsContent value="board">
          {isLoading ? (
            <div className="grid gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : (
            <div className={`grid gap-4 md:grid-cols-2 ${columns.length === 4 ? '2xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
              {columns.map((col) => {
                const items = list.filter((o) => o.status === col.status);
                return (
                  <section key={col.status} aria-label={col.title} className="rounded-xl bg-muted/60 p-3">
                    <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">
                      {col.title}
                      <span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums">{items.length}</span>
                    </h2>
                    <div className="space-y-3">
                      {items.map((o) => {
                        const buttons = actionsFor(o);
                        return (
                          <OrderTicket key={o.id} order={o} showMoney={false}>
                            {buttons.length ? buttons : null}
                          </OrderTicket>
                        );
                      })}
                      {!items.length && <p className="px-1 py-6 text-center text-sm text-muted-foreground">Nothing here</p>}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </TabsContent>
        <TabsContent value="done">
          <Card>
            <CardContent className="p-0">
              {done.data?.length ? (
                <ul className="divide-y">
                  {done.data.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                      <div>
                        <p className="font-medium">Room {o.roomNumber ?? '—'} · {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                        <p className="text-xs text-muted-foreground">
                          {o.preparedBy?.id === me.user.id ? 'You cooked it' : o.preparedBy ? `Cooked by ${o.preparedBy.name}` : ''}
                          {o.claimedBy?.id === me.user.id ? `${o.preparedBy ? ' · ' : ''}You delivered it` : ''}
                        </p>
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">{o.deliveredAt ? `Delivered ${formatTime(o.deliveredAt)}` : ''}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-6 text-center text-sm text-muted-foreground">Nothing yet in the last 24 hours.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CancelOrderDialog
        order={cancelling}
        busy={act.isPending}
        onClose={() => setCancelling(null)}
        onConfirm={(reason) => cancelling && run(cancelling, { kind: 'status', status: 'CANCELLED', reason })}
      />
    </>
  );
};

export default StaffOrders;
