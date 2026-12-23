'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { LoungeSpace, Reservation } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d = new Date()) => `${pad(d.getHours())}:${pad(Math.floor(d.getMinutes() / 5) * 5)}`;

/**
 * A walk-in (seated straight away) or a phone booking. No account or deposit
 * is needed. Typing the email of someone with a guest account links it to
 * their account, so they see it in the app and on the website.
 */
export function NewReservationDialog({
  apiBase,
  open,
  onOpenChange,
  onCreated,
  walkIn = false,
}: {
  apiBase: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (r: Reservation) => void;
  walkIn?: boolean;
}) {
  const { toast } = useToast();
  const spaces = useQuery({
    queryKey: ['lounge-spaces', apiBase],
    queryFn: () => api<{ spaces: LoungeSpace[] }>(`${apiBase}/lounge/spaces`),
    enabled: open,
  });
  const active = (spaces.data?.spaces ?? []).filter((s) => s.isActive);

  const [f, setF] = useState({
    spaceId: '',
    date: localDate(),
    time: localTime(),
    partySize: '2',
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    occasion: '',
    notes: '',
    seatNow: walkIn,
    tableLabel: '',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const spaceId = f.spaceId || active[0]?.id || '';
  const space = active.find((s) => s.id === spaceId);

  const create = useMutation({
    mutationFn: () =>
      api<{ reservation: Reservation }>(`${apiBase}/reservations`, {
        method: 'POST',
        ...json({
          spaceId,
          date: f.seatNow ? localDate() : f.date,
          time: f.seatNow ? localTime() : f.time,
          partySize: Number(f.partySize),
          guestName: f.guestName.trim(),
          guestPhone: f.guestPhone.trim() || undefined,
          guestEmail: f.guestEmail.trim() || undefined,
          occasion: f.occasion.trim() || undefined,
          notes: f.notes.trim() || undefined,
          seatNow: f.seatNow,
          tableLabel: f.seatNow ? f.tableLabel.trim() || undefined : undefined,
        }),
      }),
    onSuccess: (r) => {
      toast({ title: f.seatNow ? `Seated at ${r.reservation.tableLabel}` : 'Reservation added', description: r.reservation.reference });
      onOpenChange(false);
      setF((x) => ({ ...x, guestName: '', guestPhone: '', guestEmail: '', occasion: '', notes: '', tableLabel: '' }));
      onCreated(r.reservation);
    },
    onError: (e) => toast({ title: 'Could not add the reservation', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{f.seatNow ? 'Walk-in' : 'New reservation'}</DialogTitle>
          <DialogDescription>For people at the door or on the phone. No account or deposit needed.</DialogDescription>
        </DialogHeader>
        {!active.length && !spaces.isLoading ? (
          <p className="text-sm text-muted-foreground">There are no lounge spaces yet. A manager adds them under Lounge spaces.</p>
        ) : (
          <form id="new-reservation" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
            <div className="grid gap-2">
              <Label>Space</Label>
              <Select value={spaceId} onValueChange={(v) => set('spaceId', v)}>
                <SelectTrigger><SelectValue placeholder="Choose a space" /></SelectTrigger>
                <SelectContent>
                  {active.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} · {s.openingTime}–{s.closingTime}
                      {s.branch && active.some((o) => o.branchId !== s.branchId) ? ` · ${s.branch.name}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <span><span className="font-medium">They’re here now</span><span className="block text-xs text-muted-foreground">Seat them straight away</span></span>
              <Switch checked={f.seatNow} onCheckedChange={(v) => set('seatNow', v)} />
            </label>
            {f.seatNow ? (
              <div className="grid gap-2">
                <Label htmlFor="nr-table">Table {space?.kind === 'PRIVATE' && <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
                <Input id="nr-table" maxLength={30} value={f.tableLabel} onChange={(e) => set('tableLabel', e.target.value)} placeholder="e.g. T4" required={space?.kind !== 'PRIVATE'} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2"><Label htmlFor="nr-date">Date</Label><Input id="nr-date" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} required /></div>
                <div className="grid gap-2"><Label htmlFor="nr-time">Time</Label><Input id="nr-time" type="time" step={300} value={f.time} onChange={(e) => set('time', e.target.value)} required /></div>
              </div>
            )}
            <div className="grid grid-cols-[6rem_1fr] gap-3">
              <div className="grid gap-2">
                <Label htmlFor="nr-party">People</Label>
                <Input id="nr-party" type="number" min={space?.minPartySize ?? 1} max={space ? Math.min(space.maxPartySize, space.capacity) : 50} value={f.partySize} onChange={(e) => set('partySize', e.target.value)} required />
              </div>
              <div className="grid gap-2"><Label htmlFor="nr-name">Name</Label><Input id="nr-name" minLength={2} maxLength={80} value={f.guestName} onChange={(e) => set('guestName', e.target.value)} required /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2"><Label htmlFor="nr-phone">Phone <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="nr-phone" type="tel" maxLength={40} value={f.guestPhone} onChange={(e) => set('guestPhone', e.target.value)} /></div>
              <div className="grid gap-2"><Label htmlFor="nr-email">Email <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="nr-email" type="email" maxLength={120} value={f.guestEmail} onChange={(e) => set('guestEmail', e.target.value)} /></div>
            </div>
            {!f.seatNow && (
              <div className="grid gap-2"><Label htmlFor="nr-occasion">Occasion <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="nr-occasion" maxLength={80} value={f.occasion} onChange={(e) => set('occasion', e.target.value)} placeholder="Birthday, anniversary, business…" /></div>
            )}
            <div className="grid gap-2"><Label htmlFor="nr-notes">Notes <span className="font-normal text-muted-foreground">(optional)</span></Label><Textarea id="nr-notes" rows={2} maxLength={500} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Allergies, high chair, window seat…" /></div>
          </form>
        )}
        <DialogFooter>
          <Button type="submit" form="new-reservation" disabled={create.isPending || !spaceId}>
            {create.isPending ? 'Saving…' : f.seatNow ? 'Seat now' : 'Add reservation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
