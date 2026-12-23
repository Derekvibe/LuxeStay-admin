'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Minus, Plus } from 'lucide-react';
import { api, formatMoney, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { MenuCategory, Order, Reservation } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/**
 * Take an order at a seated table. It goes to the kitchen board and onto the
 * table bill. The menu is the branch's public menu (sold-out dishes greyed out).
 */
export function TableOrderDialog({
  reservation,
  apiBase,
  open,
  onOpenChange,
  onPlaced,
  branchSlug,
}: {
  reservation: Reservation;
  /** The branch whose menu to show (waiters' copy of a reservation doesn't carry it). */
  branchSlug?: string;
  apiBase: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPlaced: () => void;
}) {
  const { toast } = useToast();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const branch = branchSlug ?? reservation.branch?.slug ?? reservation.branchId ?? '';
  const menu = useQuery({
    queryKey: ['menu', branch],
    queryFn: () => api<{ categories: MenuCategory[] }>(`/api/menu?branch=${encodeURIComponent(branch)}`),
    enabled: open && !!branch,
  });
  const items = useMemo(() => menu.data?.categories.flatMap((c) => c.items) ?? [], [menu.data]);
  const lines = Object.entries(qty).filter(([, n]) => n > 0);
  const total = lines.reduce((sum, [id, n]) => sum + (items.find((i) => i.id === id)?.price ?? 0) * n, 0);
  const cur = reservation.currency;

  const place = useMutation({
    mutationFn: () =>
      api<{ order: Order }>(`${apiBase}/reservations/${reservation.id}/orders`, {
        method: 'POST',
        ...json({ items: lines.map(([menuItemId, quantity]) => ({ menuItemId, quantity })), notes: notes.trim() || undefined }),
      }),
    onSuccess: (r) => {
      toast({ title: 'Order sent to the kitchen', description: `${r.order.reference} · ${formatMoney(r.order.total, r.order.currency)} on the table bill` });
      setQty({});
      setNotes('');
      onOpenChange(false);
      onPlaced();
    },
    onError: (e) => toast({ title: 'Could not place the order', description: errorMessage(e), variant: 'destructive' }),
  });

  const change = (id: string, by: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(20, (q[id] ?? 0) + by)) }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Order for table {reservation.tableLabel ?? '—'}</DialogTitle>
          <DialogDescription>
            {reservation.guestName} · party of {reservation.partySize}. Goes to the kitchen and on the table bill.
          </DialogDescription>
        </DialogHeader>
        {menu.isLoading ? (
          <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : (
          <div className="space-y-5">
            {menu.data?.categories.map((c) => (
              <section key={c.id}>
                <h3 className="mb-2 text-sm font-semibold">{c.name}</h3>
                <ul className="divide-y rounded-md border">
                  {c.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <div className={i.isAvailable ? '' : 'opacity-50'}>
                        <p className="font-medium">{i.name}</p>
                        <p className="text-xs text-muted-foreground">{i.isAvailable ? formatMoney(i.price, cur) : 'Sold out'}</p>
                      </div>
                      {i.isAvailable && (
                        <div className="flex items-center gap-1">
                          <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={() => change(i.id, -1)} disabled={!qty[i.id]} aria-label={`One less ${i.name}`}>
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <span className="w-6 text-center tabular-nums" aria-live="polite">{qty[i.id] ?? 0}</span>
                          <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={() => change(i.id, 1)} aria-label={`One more ${i.name}`}>
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div className="grid gap-2">
              <Label htmlFor="table-order-notes">Notes for the kitchen <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea id="table-order-notes" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Allergies, no onions, share plates…" />
            </div>
          </div>
        )}
        <DialogFooter className="items-center gap-3 sm:justify-between">
          <p className="text-sm font-medium tabular-nums">{lines.length ? `Total ${formatMoney(total, cur)}` : 'Nothing added yet'}</p>
          <Button onClick={() => place.mutate()} disabled={!lines.length || place.isPending}>
            {place.isPending ? 'Sending…' : 'Send to kitchen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
