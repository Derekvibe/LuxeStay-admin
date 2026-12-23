'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, CalendarDays, Clock, Mail, PartyPopper, Phone, Plus, Users, Wine } from 'lucide-react';
import { api, formatMoney, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDateTime, titleCase } from '@/lib/format';
import type { Reservation, ReservationStatus } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { OrderStatusBadge, PaymentStateBadge, PaymentStatusBadge, ReservationStatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TableOrderDialog } from './TableOrderDialog';

const DONE: Partial<Record<ReservationStatus, string>> = {
  CONFIRMED: 'Reservation confirmed',
  SEATED: 'Party seated',
  COMPLETED: 'Bill closed',
  NO_SHOW: 'Marked as no-show',
  CANCELLED: 'Reservation cancelled',
  DECLINED: 'Request declined',
};

/**
 * One lounge reservation. Managers and the owner use `/api/admin`; hosts,
 * reception and waiters use `/api/staff`. What each person may do is enforced
 * by the server; this screen only offers the buttons that apply to them.
 */
export function ReservationDetailView({
  apiBase = '/api/admin',
  backTo = '/lounge',
  backLabel = 'Lounge',
  branchSlug,
}: {
  apiBase?: string;
  backTo?: string;
  backLabel?: string;
  branchSlug?: string;
}) {
  const { id } = useParams();
  const { user, isManagement } = useAuth();
  const hostLike = isManagement || !!user?.duties.some((d) => d === 'HOST' || d === 'RECEPTION');
  const { toast } = useToast();
  const qc = useQueryClient();
  const key = ['reservation', apiBase, id];
  const { data, isLoading, error, dataUpdatedAt } = useQuery({
    queryKey: key,
    queryFn: () => api<{ reservation: Reservation }>(`${apiBase}/reservations/${id}`),
    refetchInterval: 20_000,
  });

  const [table, setTable] = useState('');
  const [reason, setReason] = useState('');
  const [closing, setClosing] = useState<null | 'CANCELLED' | 'DECLINED'>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'CARD' | 'TRANSFER'>('CARD');
  const [note, setNote] = useState('');
  const [allowBalance, setAllowBalance] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ['reservations'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
    qc.invalidateQueries({ queryKey: ['staff-me'] });
  };
  const fail = (title: string) => (err: unknown) => toast({ title, description: errorMessage(err), variant: 'destructive' });

  const setStatus = useMutation({
    mutationFn: (body: { status: ReservationStatus; tableLabel?: string; reason?: string; allowBalance?: boolean }) =>
      api<{ reservation: Reservation }>(`${apiBase}/reservations/${id}/status`, { method: 'PATCH', ...json(body) }),
    onSuccess: (r, body) => {
      const approvedToPay = body.status === 'CONFIRMED' && r.reservation.status === 'PENDING_PAYMENT';
      toast({
        title: approvedToPay ? 'Approved' : (DONE[body.status] ?? 'Updated'),
        description: approvedToPay ? 'The guest has been asked to pay the fee to confirm it.' : undefined,
      });
      setClosing(null);
      setReason('');
      refresh();
    },
    onError: fail('Could not update the reservation'),
  });

  const recordPayment = useMutation({
    mutationFn: () =>
      api(`${apiBase}/reservations/${id}/payments`, { method: 'POST', ...json({ amount: Number(amount), method, note: note.trim() || undefined }) }),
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
  if (error || !data) return <p className="text-destructive">Reservation not found.</p>;

  const r = data.reservation;
  const cur = r.currency;
  const bill = r.bill;
  // "Now" is when the data was fetched (refreshed every 20 s), so rendering stays pure.
  const now = dataUpdatedAt;
  const started = !!r.startsAt && new Date(r.startsAt).getTime() <= now;
  const dueSoon = !!r.startsAt && new Date(r.startsAt).getTime() - now <= 60 * 60000;
  const payable = bill ? (r.status === 'SEATED' ? bill.balance : Math.max(bill.balance, bill.upfrontDue)) : 0;
  const isPrivate = r.kind === 'PRIVATE' || r.space?.kind === 'PRIVATE';

  return (
    <>
      <Link href={backTo} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{backLabel}</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted-foreground">{r.reference}{r.branch ? <span className="font-sans"> · {r.branch.name}</span> : null}</p>
          <h1 className="text-2xl font-semibold md:text-3xl">{r.guestName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {r.space?.name}{r.tableLabel ? ` · table ${r.tableLabel}` : ''} · {r.date ? formatDate(r.date, { year: undefined }) : ''} {r.time}{r.endTime ? `–${r.endTime}` : ''} · {r.partySize} {r.partySize === 1 ? 'person' : 'people'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <ReservationStatusBadge status={r.status} />
            {r.paymentState && r.paymentState !== 'NONE' && <PaymentStateBadge state={r.paymentState} />}
            {isPrivate && <span className="text-xs text-muted-foreground">Private hire</span>}
            {r.source === 'STAFF' && <span className="text-xs text-muted-foreground">Added by staff</span>}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {r.status === 'REQUESTED' && isManagement && (
            <>
              <Button onClick={() => setStatus.mutate({ status: 'CONFIRMED' })} disabled={setStatus.isPending}>Approve</Button>
              <Button variant="outline" onClick={() => setClosing('DECLINED')}>Decline</Button>
            </>
          )}
          {r.status === 'PENDING_PAYMENT' && isManagement && (
            <Button variant="outline" onClick={() => setStatus.mutate({ status: 'CONFIRMED' })} disabled={setStatus.isPending}>Confirm without payment</Button>
          )}
          {r.status === 'SEATED' && (
            <Button className="gap-2" onClick={() => setOrderOpen(true)}><Plus className="h-4 w-4" />Add order</Button>
          )}
          {hostLike && ['PENDING_PAYMENT', 'CONFIRMED', 'SEATED'].includes(r.status) && payable > 0 && (
            <Button variant="outline" className="gap-2" onClick={() => { setAmount(String(payable)); setPayOpen(true); }}><Banknote className="h-4 w-4" />Take payment</Button>
          )}
          {hostLike && r.status === 'SEATED' && (
            <Button
              variant="outline"
              onClick={() => setStatus.mutate({ status: 'COMPLETED', allowBalance: allowBalance || undefined })}
              disabled={setStatus.isPending || (!!bill && bill.balance > 0 && !allowBalance)}
            >
              Close bill
            </Button>
          )}
          {hostLike && r.status === 'CONFIRMED' && started && (
            <Button variant="ghost" onClick={() => setStatus.mutate({ status: 'NO_SHOW' })} disabled={setStatus.isPending}>No-show</Button>
          )}
          {hostLike && ['PENDING_PAYMENT', 'CONFIRMED'].includes(r.status) && (
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setClosing('CANCELLED')}>Cancel</Button>
          )}
        </div>
      </div>

      {r.status === 'SEATED' && bill && bill.balance > 0 && hostLike && (
        <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <p><span className="font-semibold">{formatMoney(bill.balance, cur)} to pay.</span> Take payment before closing the bill.</p>
          {isManagement && (
            <label className="mt-2 flex items-center gap-2">
              <Checkbox checked={allowBalance} onCheckedChange={(v) => setAllowBalance(v === true)} /> Manager override: close the bill with money owing
            </label>
          )}
        </div>
      )}
      {r.status === 'REQUESTED' && !isManagement && (
        <p className="mb-6 rounded-lg border bg-muted/50 p-4 text-sm text-muted-foreground">A manager approves or declines private hire requests.</p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {r.status === 'CONFIRMED' && hostLike && (
            <Card className="border-primary/40">
              <CardHeader><CardTitle className="text-base font-semibold">Seat the party</CardTitle></CardHeader>
              <CardContent>
                {dueSoon ? (
                  <form
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                    onSubmit={(e) => { e.preventDefault(); setStatus.mutate({ status: 'SEATED', tableLabel: table.trim() || undefined }); }}
                  >
                    <div className="grid flex-1 gap-2">
                      <Label htmlFor="table">Table {isPrivate && <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
                      <Input id="table" maxLength={30} value={table} onChange={(e) => setTable(e.target.value)} placeholder={isPrivate ? r.space?.name : 'e.g. T4'} required={!isPrivate} />
                    </div>
                    <Button type="submit" className="gap-2" disabled={setStatus.isPending}><Wine className="h-4 w-4" />Seat</Button>
                  </form>
                ) : (
                  <p className="text-sm text-muted-foreground">You can seat them from an hour before their time ({r.time}).</p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Reservation</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="flex gap-3"><CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Date</dt><dd className="font-medium">{r.date ? formatDate(r.date) : '—'}</dd></div></div>
                <div className="flex gap-3"><Clock className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Time</dt><dd className="font-medium">{r.time}{r.endTime ? ` – ${r.endTime}` : ''}</dd></div></div>
                <div className="flex gap-3"><Users className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Party</dt><dd className="font-medium">{r.partySize}</dd></div></div>
                {r.occasion && <div className="flex gap-3"><PartyPopper className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><div><dt className="text-muted-foreground">Occasion</dt><dd className="font-medium">{r.occasion}</dd></div></div>}
              </dl>
              {r.notes && <div className="mt-5 rounded-md bg-muted p-3 text-sm"><p className="mb-1 font-medium">Notes</p><p className="whitespace-pre-line text-muted-foreground">{r.notes}</p></div>}
              {r.cancelReason && <p className="mt-4 text-sm text-muted-foreground">{titleCase(r.status)}: {r.cancelReason}</p>}
              {r.createdAt && (
                <p className="mt-5 text-xs text-muted-foreground">
                  Booked {formatDateTime(r.createdAt)}
                  {r.approvedAt && ` · approved ${formatDateTime(r.approvedAt)}`}
                  {r.seatedAt && ` · seated ${formatDateTime(r.seatedAt)}`}
                  {r.completedAt && ` · bill closed ${formatDateTime(r.completedAt)}`}
                  {r.holdExpiresAt && r.status === 'PENDING_PAYMENT' && ` · payment due by ${formatDateTime(r.holdExpiresAt)}`}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Orders</CardTitle></CardHeader>
            <CardContent className="divide-y p-0">
              {r.orders?.length ? (
                r.orders.map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
                    <div>
                      <p className="font-medium">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {o.reference} · {formatDateTime(o.createdAt)} · {o.paymentMethod === 'ONLINE' ? 'paid online' : 'table bill'}
                        {o.placedBy ? ` · via ${o.placedBy.name}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3"><OrderStatusBadge status={o.status} />{cur && <span className="tabular-nums">{formatMoney(o.total, cur)}</span>}</div>
                  </div>
                ))
              ) : (
                <p className="px-6 pb-6 text-sm text-muted-foreground">{r.status === 'SEATED' ? 'Nothing ordered yet.' : 'Orders can be taken once the party is seated.'}</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {(r.guestPhone !== undefined || r.guestEmail !== undefined) && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Guest</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium">{r.guestName}{!r.userId && <span className="font-normal text-muted-foreground"> · no account</span>}</p>
                {r.guestEmail && <a href={`mailto:${r.guestEmail}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Mail className="h-4 w-4" />{r.guestEmail}</a>}
                {r.guestPhone && <a href={`tel:${r.guestPhone}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Phone className="h-4 w-4" />{r.guestPhone}</a>}
              </CardContent>
            </Card>
          )}

          {bill && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Table bill</CardTitle></CardHeader>
              <CardContent>
                <dl className="space-y-1.5 text-sm">
                  {bill.hireFee > 0 && <div className="flex justify-between"><dt>Hire fee</dt><dd className="tabular-nums">{formatMoney(bill.hireFee, cur)}</dd></div>}
                  <div className="flex justify-between"><dt>Food and drinks</dt><dd className="tabular-nums">{formatMoney(bill.dining, cur)}</dd></div>
                  <div className="flex justify-between border-t pt-1.5 font-medium"><dt>Total</dt><dd className="tabular-nums">{formatMoney(bill.charges, cur)}</dd></div>
                  <div className="flex justify-between text-muted-foreground"><dt>Paid{(r.depositAmount ?? 0) > 0 ? ' (deposit included)' : ''}</dt><dd className="tabular-nums">−{formatMoney(bill.paid, cur)}</dd></div>
                  {bill.refunded > 0 && <div className="flex justify-between text-muted-foreground"><dt>Refunded</dt><dd className="tabular-nums">{formatMoney(bill.refunded, cur)}</dd></div>}
                  <div className="flex justify-between border-t pt-1.5 text-base font-semibold"><dt>{bill.credit > 0 ? 'Deposit left' : 'To pay'}</dt><dd className="tabular-nums">{formatMoney(bill.credit > 0 ? bill.credit : bill.balance, cur)}</dd></div>
                </dl>
                {r.status === 'PENDING_PAYMENT' && bill.upfrontDue > 0 && (
                  <p className="mt-3 text-xs text-muted-foreground">{formatMoney(bill.upfrontDue, cur)} due to hold this reservation.</p>
                )}
              </CardContent>
            </Card>
          )}

          {r.payments && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Payments</CardTitle></CardHeader>
              <CardContent className="p-0">
                {r.payments.length ? (
                  <ul className="divide-y">
                    {r.payments.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-sm">
                        <div>
                          <p className="font-medium tabular-nums">{formatMoney(p.amount, p.currency)} <span className="font-normal text-muted-foreground">· {p.provider === 'desk' ? `At the table, ${titleCase(p.method)}` : `Online (${p.provider})`}</span></p>
                          <p className="text-xs text-muted-foreground">{p.purpose === 'ORDER' ? 'Order · ' : ''}{formatDateTime(p.paidAt ?? p.createdAt)}{p.note ? ` · ${p.note}` : ''}</p>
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
          )}
        </div>
      </div>

      <TableOrderDialog reservation={r} apiBase={apiBase} branchSlug={branchSlug} open={orderOpen} onOpenChange={setOrderOpen} onPlaced={refresh} />

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record a payment</DialogTitle>
            <DialogDescription>Up to {formatMoney(payable, cur)}. Record money you have actually received.</DialogDescription>
          </DialogHeader>
          <form id="table-pay" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); recordPayment.mutate(); }}>
            <div className="grid gap-2"><Label htmlFor="amount">Amount</Label><Input id="amount" type="number" inputMode="decimal" min="0.01" step="0.01" max={payable} value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
            <div className="grid gap-2">
              <Label>Method</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="CARD">Card terminal</SelectItem><SelectItem value="CASH">Cash</SelectItem><SelectItem value="TRANSFER">Bank transfer</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label htmlFor="note">Note <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Receipt no., terminal ref…" /></div>
          </form>
          <DialogFooter><Button type="submit" form="table-pay" disabled={recordPayment.isPending}>{recordPayment.isPending ? 'Saving…' : 'Record payment'}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!closing} onOpenChange={(o) => { if (!o) setClosing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{closing === 'DECLINED' ? `Decline ${r.reference}?` : `Cancel ${r.reference}?`}</DialogTitle>
            <DialogDescription>
              The time is freed straight away. This can’t be undone.
              {bill && bill.paid > 0 ? ` ${formatMoney(bill.paid, cur)} has been paid; refund it separately and mark it refunded.` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2"><Label htmlFor="reason">Reason (shown to the guest)</Label><Textarea id="reason" maxLength={300} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <DialogFooter>
            <Button variant="destructive" onClick={() => closing && setStatus.mutate({ status: closing, reason: reason.trim() || undefined })} disabled={setStatus.isPending}>
              {closing === 'DECLINED' ? 'Decline request' : 'Cancel reservation'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
