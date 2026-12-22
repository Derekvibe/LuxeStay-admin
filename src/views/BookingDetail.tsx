'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, CalendarDays, DoorOpen, Mail, Phone, Users } from 'lucide-react';
import { api, formatMoney, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDateTime, titleCase } from '@/lib/format';
import type { Booking, BookingStatus, RoomUnit } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { BookingStatusBadge, HousekeepingBadge, OrderStatusBadge, PaymentStateBadge, PaymentStatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';

type Detail = { booking: Booking; assignableUnits: RoomUnit[] };

/**
 * One booking. Used by managers / the owner (`/api/admin`) and by reception
 * staff (`/api/staff`); refunds and the balance override are management-only
 * and the server enforces the same rules.
 */
export function BookingDetailView({ apiBase = '/api/admin', backTo = '/bookings', backLabel = 'Bookings' }: { apiBase?: string; backTo?: string; backLabel?: string }) {
  const { id } = useParams();
  const { isManagement } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const key = ['booking', apiBase, id];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => api<Detail>(`${apiBase}/bookings/${id}`) });

  const [unitId, setUnitId] = useState<string>('');
  const [cancelReason, setCancelReason] = useState('');
  const [allowBalance, setAllowBalance] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'CARD' | 'TRANSFER'>('CARD');
  const [note, setNote] = useState('');

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ['admin-bookings'] });
    qc.invalidateQueries({ queryKey: ['staff-bookings'] });
    qc.invalidateQueries({ queryKey: ['staff-me'] });
    qc.invalidateQueries({ queryKey: ['board'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
  };
  const fail = (title: string) => (err: unknown) => toast({ title, description: errorMessage(err), variant: 'destructive' });

  const setStatus = useMutation({
    mutationFn: (body: { status: BookingStatus; roomUnitId?: string; reason?: string; allowBalance?: boolean }) =>
      api<{ booking: Booking }>(`${apiBase}/bookings/${id}/status`, { method: 'PATCH', ...json(body) }),
    onSuccess: (_d, body) => {
      toast({ title: { CONFIRMED: 'Booking confirmed', CHECKED_IN: 'Guest checked in', CHECKED_OUT: 'Guest checked out', CANCELLED: 'Booking cancelled', PENDING: 'Updated' }[body.status] });
      setCancelOpen(false);
      refresh();
    },
    onError: fail('Could not update booking'),
  });

  const recordPayment = useMutation({
    mutationFn: () => api(`${apiBase}/bookings/${id}/payments`, { method: 'POST', ...json({ amount: Number(amount), method, note: note.trim() || undefined }) }),
    onSuccess: () => {
      toast({ title: 'Payment recorded' });
      setPayOpen(false);
      setNote('');
      refresh();
    },
    onError: fail('Could not record payment'),
  });

  const refund = useMutation({
    mutationFn: (paymentId: string) => api(`/api/admin/payments/${paymentId}/refund`, { method: 'POST', ...json({}) }),
    onSuccess: () => {
      toast({ title: 'Marked as refunded', description: 'Remember to return the money through the original payment method.' });
      refresh();
    },
    onError: fail('Could not mark refund'),
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64" /></div>;
  if (error || !data) return <p className="text-destructive">Booking not found.</p>;

  const b = data.booking;
  const cur = b.currency;
  const f = b.folio;
  const units = data.assignableUnits;
  const chosenUnit = unitId || units.find((u) => u.housekeeping === 'CLEAN')?.id || units[0]?.id || '';

  return (
    <>
      <Link href={backTo} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{backLabel}</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted-foreground">{b.reference}{b.branch ? <span className="font-sans"> · {b.branch.name}</span> : null}</p>
          <h1 className="text-2xl font-semibold md:text-3xl">{b.guest?.name}</h1>
          <div className="mt-2 flex flex-wrap gap-2"><BookingStatusBadge status={b.status} />{b.paymentState && b.status !== 'CANCELLED' && <PaymentStateBadge state={b.paymentState} />}</div>
        </div>

        <div className="flex flex-wrap gap-2">
          {b.status === 'PENDING' && isManagement && (
            <Button variant="outline" onClick={() => setStatus.mutate({ status: 'CONFIRMED' })} disabled={setStatus.isPending}>Confirm without payment</Button>
          )}
          {b.status === 'CHECKED_IN' && (
            <Button onClick={() => setStatus.mutate({ status: 'CHECKED_OUT', allowBalance: allowBalance || undefined })} disabled={setStatus.isPending || (!!f && f.balance > 0 && !allowBalance)}>
              Check out
            </Button>
          )}
          {['CONFIRMED', 'PENDING', 'CHECKED_IN'].includes(b.status) && f && f.balance > 0 && (
            <Dialog open={payOpen} onOpenChange={(o) => { setPayOpen(o); if (o) setAmount(String(f.balance)); }}>
              <DialogTrigger asChild><Button variant={b.status === 'CHECKED_IN' ? 'outline' : 'default'} className="gap-2"><Banknote className="h-4 w-4" />Take payment</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Record a front-desk payment</DialogTitle>
                  <DialogDescription>Outstanding balance {formatMoney(f.balance, cur)}. Record money you have actually received.</DialogDescription>
                </DialogHeader>
                <form id="pay-form" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); recordPayment.mutate(); }}>
                  <div className="grid gap-2"><Label htmlFor="amount">Amount</Label><Input id="amount" type="number" inputMode="decimal" min="0.01" step="0.01" max={f.balance} value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
                  <div className="grid gap-2">
                    <Label>Method</Label>
                    <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="CARD">Card terminal</SelectItem><SelectItem value="CASH">Cash</SelectItem><SelectItem value="TRANSFER">Bank transfer</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2"><Label htmlFor="note">Note <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Receipt no., terminal ref…" /></div>
                </form>
                <DialogFooter><Button type="submit" form="pay-form" disabled={recordPayment.isPending}>{recordPayment.isPending ? 'Saving…' : 'Record payment'}</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          {['PENDING', 'CONFIRMED'].includes(b.status) && (
            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
              <DialogTrigger asChild><Button variant="ghost" className="text-destructive hover:text-destructive">Cancel booking</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Cancel {b.reference}?</DialogTitle>
                  <DialogDescription>The room is released immediately. This can’t be undone.{f && f.paid > 0 ? ` The guest has paid ${formatMoney(f.paid, cur)}; issue any refund separately and mark it below.` : ''}</DialogDescription>
                </DialogHeader>
                <div className="grid gap-2"><Label htmlFor="reason">Reason (shown to the guest)</Label><Textarea id="reason" maxLength={300} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={2} /></div>
                <DialogFooter>
                  <Button variant="destructive" onClick={() => setStatus.mutate({ status: 'CANCELLED', reason: cancelReason.trim() || undefined })} disabled={setStatus.isPending}>Cancel booking</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {b.status === 'CHECKED_IN' && f && f.balance > 0 && (
        <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <p><span className="font-semibold">{formatMoney(f.balance, cur)} outstanding.</span> Take payment before checking out.</p>
          {isManagement && (
            <label className="mt-2 flex items-center gap-2">
              <Checkbox checked={allowBalance} onCheckedChange={(v) => setAllowBalance(v === true)} /> Manager override: check out with a balance owing
            </label>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {b.status === 'CONFIRMED' && (
            <Card className="border-primary/40">
              <CardHeader><CardTitle className="text-base font-semibold">Check in</CardTitle></CardHeader>
              <CardContent>
                {units.length ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="grid flex-1 gap-2">
                      <Label>Assign a {b.room?.name} room</Label>
                      <Select value={chosenUnit} onValueChange={setUnitId}>
                        <SelectTrigger><SelectValue placeholder="Choose a room" /></SelectTrigger>
                        <SelectContent>
                          {units.map((u) => (
                            <SelectItem key={u.id} value={u.id}>Room {u.number}{u.floor ? ` · floor ${u.floor}` : ''}{u.housekeeping === 'DIRTY' ? ' · needs cleaning' : ''}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={() => setStatus.mutate({ status: 'CHECKED_IN', roomUnitId: chosenUnit })} disabled={!chosenUnit || setStatus.isPending} className="gap-2">
                      <DoorOpen className="h-4 w-4" />Check in
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No free {b.room?.name} rooms right now. Free up or add a room on the Front desk / Rooms pages.</p>
                )}
                {units.find((u) => u.id === chosenUnit)?.housekeeping === 'DIRTY' && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><HousekeepingBadge value="DIRTY" /> This room hasn’t been marked clean yet.</p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Stay</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="flex gap-3"><CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Dates</dt><dd className="font-medium">{formatDate(b.checkIn)} → {formatDate(b.checkOut)}</dd><dd className="text-xs text-muted-foreground">{b.nights} nights</dd></div></div>
                <div className="flex gap-3"><DoorOpen className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Room</dt><dd className="font-medium">{b.room?.name}{b.roomNumber ? ` · Room ${b.roomNumber}` : ''}</dd></div></div>
                <div className="flex gap-3"><Users className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Guests</dt><dd className="font-medium">{b.guests}</dd></div></div>
                <div className="flex gap-3"><Banknote className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Chose to pay</dt><dd className="font-medium">{b.paymentMethod === 'ONLINE' ? 'Online' : 'At the hotel'}</dd></div></div>
              </dl>
              {b.specialRequests && <div className="mt-5 rounded-md bg-muted p-3 text-sm"><p className="mb-1 font-medium">Special requests</p><p className="whitespace-pre-line text-muted-foreground">{b.specialRequests}</p></div>}
              {b.cancelReason && <p className="mt-4 text-sm text-muted-foreground">Cancelled: {b.cancelReason}</p>}
              <p className="mt-5 text-xs text-muted-foreground">
                Booked {formatDateTime(b.createdAt)}
                {b.checkedInAt && ` · checked in ${formatDateTime(b.checkedInAt)}`}
                {b.checkedOutAt && ` · checked out ${formatDateTime(b.checkedOutAt)}`}
              </p>
            </CardContent>
          </Card>

          {!!b.orders?.length && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Room service</CardTitle></CardHeader>
              <CardContent className="divide-y p-0">
                {b.orders.map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
                    <div>
                      <p className="font-medium">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                      <p className="font-mono text-xs text-muted-foreground">{o.reference} · {formatDateTime(o.createdAt)} · {o.paymentMethod === 'ROOM_CHARGE' ? 'room charge' : 'online'}</p>
                    </div>
                    <div className="flex items-center gap-3"><OrderStatusBadge status={o.status} /><span className="tabular-nums">{formatMoney(o.total, cur)}</span></div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Guest</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{b.guest?.name}</p>
              {b.guest?.email && <a href={`mailto:${b.guest.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Mail className="h-4 w-4" />{b.guest.email}</a>}
              {b.guest?.phone && <a href={`tel:${b.guest.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Phone className="h-4 w-4" />{b.guest.phone}</a>}
            </CardContent>
          </Card>

          {f && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Bill</CardTitle></CardHeader>
              <CardContent>
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between"><dt>Room · {b.nights} × {formatMoney(b.pricePerNight, cur)}</dt><dd className="tabular-nums">{formatMoney(f.room, cur)}</dd></div>
                  <div className="flex justify-between"><dt>Room service (charged to room)</dt><dd className="tabular-nums">{formatMoney(f.roomService, cur)}</dd></div>
                  <div className="flex justify-between border-t pt-1.5 font-medium"><dt>Total charges</dt><dd className="tabular-nums">{formatMoney(f.charges, cur)}</dd></div>
                  <div className="flex justify-between text-muted-foreground"><dt>Paid</dt><dd className="tabular-nums">−{formatMoney(f.paid, cur)}</dd></div>
                  {f.refunded > 0 && <div className="flex justify-between text-muted-foreground"><dt>Refunded</dt><dd className="tabular-nums">{formatMoney(f.refunded, cur)}</dd></div>}
                  <div className="flex justify-between border-t pt-1.5 text-base font-semibold"><dt>Balance</dt><dd className="tabular-nums">{formatMoney(f.balance, cur)}</dd></div>
                </dl>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Payments</CardTitle></CardHeader>
            <CardContent className="p-0">
              {b.payments?.length ? (
                <ul className="divide-y">
                  {b.payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-sm">
                      <div>
                        <p className="font-medium tabular-nums">{formatMoney(p.amount, p.currency)} <span className="font-normal text-muted-foreground">· {p.provider === 'desk' ? `Front desk, ${titleCase(p.method)}` : `Online (${p.provider})`}</span></p>
                        <p className="text-xs text-muted-foreground">{p.purpose === 'ORDER' ? 'Room service · ' : ''}{formatDateTime(p.paidAt ?? p.createdAt)}{p.note ? ` · ${p.note}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <PaymentStatusBadge status={p.status} />
                        {isManagement && p.status === 'SUCCEEDED' && (
                          <Button size="sm" variant="ghost" disabled={refund.isPending} onClick={() => { if (window.confirm(`Mark ${formatMoney(p.amount, p.currency)} as refunded? Do this only after returning the money.`)) refund.mutate(p.id); }}>
                            Mark refunded
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-6 pb-6 text-sm text-muted-foreground">No payments yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

const BookingDetail = () => <BookingDetailView />;

export default BookingDetail;
