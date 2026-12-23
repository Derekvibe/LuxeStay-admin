'use client';

import { useState } from 'react';
import { BellRing, Clock, DoorOpen, Hand, Wine } from 'lucide-react';
import { formatMoney } from '@/lib/api';
import type { Order } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const waited = (m: number) => (m < 1 ? 'just now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`);

/** Where an order goes: "Room 204", or "Table T4 · The Lounge" for dine-in. */
export const orderPlace = (o: Order) =>
  o.destination === 'TABLE'
    ? `Table ${o.table?.label ?? '—'}${o.table?.spaceName ? ` · ${o.table.spaceName}` : ''}`
    : `Room ${o.roomNumber ?? '—'}`;

const PAID_HOW: Record<Order['paymentMethod'], string> = {
  ROOM_CHARGE: 'Charge to room',
  TABLE_BILL: 'On the table bill',
  ONLINE: 'Paid online',
};

/** One order ticket (room service or a lounge table). Actions are passed in by the board that shows it. */
export function OrderTicket({ order, children, showMoney = true }: { order: Order; children?: React.ReactNode; showMoney?: boolean }) {
  return (
    <Card className={cn(order.alert && 'border-amber-400 dark:border-amber-700', order.mine && 'border-primary')}>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-lg font-semibold">
              {order.destination === 'TABLE' ? (
                <Wine className="h-4 w-4 text-muted-foreground" aria-hidden />
              ) : (
                <DoorOpen className="h-4 w-4 text-muted-foreground" aria-hidden />
              )}
              {orderPlace(order)}
            </p>
            <p className="text-xs text-muted-foreground">
              {order.guest?.name} · <span className="font-mono">{order.reference}</span>
            </p>
          </div>
          <span className={cn('flex items-center gap-1 text-xs tabular-nums', order.alert ? 'font-medium text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
            {order.alert ? <BellRing className="h-3 w-3" aria-hidden /> : <Clock className="h-3 w-3" aria-hidden />}
            {waited(order.waitingMinutes)}
          </span>
        </div>
        <ul className="space-y-1 text-sm">
          {order.items.map((i) => (
            <li key={i.id}>
              <span className="font-semibold tabular-nums">{i.quantity}×</span> {i.name}
            </li>
          ))}
        </ul>
        {order.notes && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">“{order.notes}”</p>}
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Hand className="h-3 w-3" aria-hidden />
          {order.claimedBy ? (order.mine ? 'You are taking this' : `Taken by ${order.claimedBy.name}`) : order.alert ? <span className="font-medium text-amber-700 dark:text-amber-400">Nobody has taken this yet</span> : 'Not taken yet'}
          {order.preparedBy && ` · cooked by ${order.preparedBy.name}`}
          {order.placedBy && ` · ordered via ${order.placedBy.name}`}
        </p>
        {showMoney && (
          <p className="text-xs text-muted-foreground">
            {formatMoney(order.total, order.currency)} · {PAID_HOW[order.paymentMethod] ?? order.paymentMethod}
          </p>
        )}
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </CardContent>
    </Card>
  );
}

/** Asks for a reason before cancelling an order. */
export function CancelOrderDialog({
  order,
  onClose,
  onConfirm,
  busy,
}: {
  order: Order | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  busy: boolean;
}) {
  const [reason, setReason] = useState('');
  return (
    <Dialog open={!!order} onOpenChange={(o) => { if (!o) { onClose(); setReason(''); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel order {order?.reference}?</DialogTitle>
          <DialogDescription>{order ? orderPlace(order) : ''}. The guest sees the reason. This can’t be undone.</DialogDescription>
        </DialogHeader>
        <form
          id="cancel-order"
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) onConfirm(reason.trim());
          }}
        >
          <Label htmlFor="cancel-reason">Reason</Label>
          <Textarea id="cancel-reason" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Kitchen has run out of salmon" required />
        </form>
        <DialogFooter>
          <Button type="submit" form="cancel-order" variant="destructive" disabled={busy || !reason.trim()}>
            Cancel order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
