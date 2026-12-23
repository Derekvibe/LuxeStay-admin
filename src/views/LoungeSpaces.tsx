'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api, formatMoney, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { previewUrl } from '@/lib/images';
import type { LoungeSpace, SpaceKind, SpacePricing } from '@/lib/types';
import { useBranch } from '@/contexts/BranchContext';
import { useToast } from '@/hooks/use-toast';
import { NeedsBranch, PageHeader } from '@/components/AdminLayout';
import { ImageUpload } from '@/components/ImageUpload';
import { Pill } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const KIND_LABEL: Record<SpaceKind, string> = { TABLES: 'Table bookings', PRIVATE: 'Private hire' };
const PRICING_LABEL: Record<SpacePricing, string> = { FREE: 'Free to book', DEPOSIT: 'Deposit per person', HIRE_FEE: 'Hire fee' };

export const priceLine = (s: LoungeSpace) =>
  s.pricing === 'FREE'
    ? 'Free to book'
    : s.pricing === 'DEPOSIT'
      ? `${formatMoney(s.price, s.currency)} deposit per person`
      : `${formatMoney(s.price, s.currency)} hire fee`;

type Form = {
  name: string;
  description: string;
  imageUrl: string | null;
  kind: SpaceKind;
  capacity: string;
  minPartySize: string;
  maxPartySize: string;
  openingTime: string;
  closingTime: string;
  slotMinutes: string;
  durationMinutes: string;
  pricing: SpacePricing;
  price: string;
  terms: string;
  isActive: boolean;
  sortOrder: string;
};

const blank: Form = {
  name: '',
  description: '',
  imageUrl: null,
  kind: 'TABLES',
  capacity: '30',
  minPartySize: '1',
  maxPartySize: '8',
  openingTime: '12:00',
  closingTime: '23:00',
  slotMinutes: '30',
  durationMinutes: '120',
  pricing: 'FREE',
  price: '0',
  terms: '',
  isActive: true,
  sortOrder: '0',
};

const toForm = (s: LoungeSpace): Form => ({
  name: s.name,
  description: s.description ?? '',
  imageUrl: s.imagePath,
  kind: s.kind,
  capacity: String(s.capacity),
  minPartySize: String(s.minPartySize),
  maxPartySize: String(s.maxPartySize),
  openingTime: s.openingTime,
  closingTime: s.closingTime,
  slotMinutes: String(s.slotMinutes),
  durationMinutes: String(s.durationMinutes),
  pricing: s.pricing,
  price: String(s.price),
  terms: s.terms ?? '',
  isActive: s.isActive,
  sortOrder: String(s.sortOrder),
});

function SpaceDialog({ space, open, onOpenChange, branchId }: { space: LoungeSpace | null; open: boolean; onOpenChange: (o: boolean) => void; branchId: string | null }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState<Form>(space ? toForm(space) : blank);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        ...(space ? {} : { branchId: branchId ?? undefined }),
        name: f.name.trim(),
        description: f.description.trim() || null,
        imageUrl: f.imageUrl,
        kind: f.kind,
        capacity: Number(f.capacity),
        minPartySize: Number(f.minPartySize),
        maxPartySize: Number(f.maxPartySize),
        openingTime: f.openingTime,
        closingTime: f.closingTime,
        slotMinutes: Number(f.slotMinutes),
        durationMinutes: Number(f.durationMinutes),
        pricing: f.pricing,
        price: f.pricing === 'FREE' ? 0 : Number(f.price),
        terms: f.terms.trim() || null,
        isActive: f.isActive,
        sortOrder: Number(f.sortOrder),
      };
      return space
        ? api(`/api/admin/lounge/spaces/${space.id}`, { method: 'PATCH', ...json(body) })
        : api('/api/admin/lounge/spaces', { method: 'POST', ...json(body) });
    },
    onSuccess: () => {
      toast({ title: space ? 'Space saved' : 'Space added' });
      qc.invalidateQueries({ queryKey: ['lounge-spaces'] });
      onOpenChange(false);
    },
    onError: (e) => toast({ title: 'Could not save the space', description: errorMessage(e), variant: 'destructive' }),
  });

  const overnight = f.closingTime <= f.openingTime;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{space ? `Edit ${space.name}` : 'New lounge space'}</DialogTitle>
          <DialogDescription>A part of the lounge or restaurant guests can reserve: the main room, a terrace, a private room…</DialogDescription>
        </DialogHeader>
        <form id="space-form" className="grid gap-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <div className="grid gap-4">
              <div className="grid gap-2"><Label htmlFor="sp-name">Name</Label><Input id="sp-name" minLength={2} maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Rooftop Terrace" required /></div>
              <div className="grid gap-2"><Label htmlFor="sp-desc">Description</Label><Textarea id="sp-desc" rows={3} maxLength={1000} value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label>Photo</Label><ImageUpload value={f.imageUrl} onChange={(v) => set('imageUrl', v)} /></div>
          </div>

          <div className="grid gap-2">
            <Label>How it’s booked</Label>
            <Select value={f.kind} onValueChange={(v) => set('kind', v as SpaceKind)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TABLES">Table bookings: parties share the space</SelectItem>
                <SelectItem value="PRIVATE">Private hire: one party has the whole space; a manager approves each request</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2"><Label htmlFor="sp-cap">{f.kind === 'PRIVATE' ? 'Most guests' : 'Seats'}</Label><Input id="sp-cap" type="number" min={1} max={1000} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} required /></div>
            <div className="grid gap-2"><Label htmlFor="sp-min">Smallest party</Label><Input id="sp-min" type="number" min={1} value={f.minPartySize} onChange={(e) => set('minPartySize', e.target.value)} required /></div>
            <div className="grid gap-2"><Label htmlFor="sp-max">Largest party</Label><Input id="sp-max" type="number" min={1} value={f.maxPartySize} onChange={(e) => set('maxPartySize', e.target.value)} required /></div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="grid gap-2"><Label htmlFor="sp-open">Opens</Label><Input id="sp-open" type="time" value={f.openingTime} onChange={(e) => set('openingTime', e.target.value)} required /></div>
            <div className="grid gap-2"><Label htmlFor="sp-close">Closes</Label><Input id="sp-close" type="time" value={f.closingTime} onChange={(e) => set('closingTime', e.target.value)} required /></div>
            <div className="grid gap-2">
              <Label>Times every</Label>
              <Select value={f.slotMinutes} onValueChange={(v) => set('slotMinutes', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="15">15 min</SelectItem><SelectItem value="30">30 min</SelectItem><SelectItem value="60">Hour</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label htmlFor="sp-dur">Each lasts (min)</Label><Input id="sp-dur" type="number" min={30} max={720} step={15} value={f.durationMinutes} onChange={(e) => set('durationMinutes', e.target.value)} required /></div>
          </div>
          {overnight && <p className="-mt-3 text-xs text-muted-foreground">Closes after midnight (the next day).</p>}

          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <div className="grid gap-2">
              <Label>Payment when booking</Label>
              <Select value={f.pricing} onValueChange={(v) => set('pricing', v as SpacePricing)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="FREE">Free: they pay for what they order</SelectItem>
                  <SelectItem value="DEPOSIT">Deposit per person, paid online and taken off the bill</SelectItem>
                  <SelectItem value="HIRE_FEE">Hire fee, added to the bill</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {f.pricing !== 'FREE' && (
              <div className="grid gap-2"><Label htmlFor="sp-price">{f.pricing === 'DEPOSIT' ? 'Per person' : 'Fee'}</Label><Input id="sp-price" type="number" min="0.01" step="0.01" value={f.price} onChange={(e) => set('price', e.target.value)} required /></div>
            )}
          </div>

          <div className="grid gap-2"><Label htmlFor="sp-terms">What guests should know <span className="font-normal text-muted-foreground">(optional)</span></Label><Textarea id="sp-terms" rows={2} maxLength={1000} value={f.terms} onChange={(e) => set('terms', e.target.value)} placeholder="Dress code, minimum spend, how long tables are held…" /></div>

          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm"><span className="font-medium">Guests can book it</span><Switch checked={f.isActive} onCheckedChange={(v) => set('isActive', v)} /></label>
            <div className="grid gap-2"><Label htmlFor="sp-sort">Order</Label><Input id="sp-sort" type="number" min={0} max={1000} value={f.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></div>
          </div>
        </form>
        <DialogFooter><Button type="submit" form="space-form" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const LoungeSpaces = () => {
  const { branchId } = useBranch();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<LoungeSpace | 'new' | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['lounge-spaces', '/api/admin', branchId],
    queryFn: () => api<{ spaces: LoungeSpace[] }>('/api/admin/lounge/spaces'),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/admin/lounge/spaces/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast({ title: 'Space deleted' });
      qc.invalidateQueries({ queryKey: ['lounge-spaces'] });
    },
    onError: (e) => toast({ title: 'Could not delete', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <>
      <PageHeader
        title="Lounge spaces"
        description="The parts of your lounge or restaurant people can reserve, including visitors who aren’t staying."
        actions={<Button className="gap-2" onClick={() => setEditing('new')}><Plus className="h-4 w-4" />New space</Button>}
      />
      <NeedsBranch what="lounge spaces">
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-40" />)}</div>
        ) : data?.spaces.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {data.spaces.map((s) => (
              <Card key={s.id} className={s.isActive ? '' : 'opacity-70'}>
                <CardContent className="flex gap-4 p-4">
                  {s.imagePath ? (
                    <img src={previewUrl(s.imagePath, 240)!} alt="" className="h-24 w-32 shrink-0 rounded-md object-cover" />
                  ) : (
                    <div className="h-24 w-32 shrink-0 rounded-md bg-muted" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">{s.name}</p>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete ${s.name}? Spaces with reservations can only be switched off.`)) remove.mutate(s.id); }} aria-label={`Delete ${s.name}`}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Pill tone={s.kind === 'PRIVATE' ? 'info' : 'neutral'}>{KIND_LABEL[s.kind]}</Pill>
                      <Pill tone={s.pricing === 'FREE' ? 'neutral' : 'warn'}>{PRICING_LABEL[s.pricing]}</Pill>
                      {!s.isActive && <Pill tone="bad">Not bookable</Pill>}
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="h-3 w-3" aria-hidden />{s.openingTime}–{s.closingTime} · {s.durationMinutes} min each, every {s.slotMinutes} min</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="h-3 w-3" aria-hidden />{s.kind === 'PRIVATE' ? `${s.minPartySize}–${s.maxPartySize} guests` : `${s.capacity} seats · parties of ${s.minPartySize}–${s.maxPartySize}`}</p>
                    <p className="text-xs text-muted-foreground">{priceLine(s)}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card><CardContent className="py-14 text-center text-sm text-muted-foreground">No lounge spaces yet. Add one so guests and visitors can reserve a table.</CardContent></Card>
        )}
      </NeedsBranch>
      {editing && (
        <SpaceDialog key={editing === 'new' ? 'new' : editing.id} space={editing === 'new' ? null : editing} branchId={branchId} open onOpenChange={(o) => { if (!o) setEditing(null); }} />
      )}
    </>
  );
};

export default LoungeSpaces;
