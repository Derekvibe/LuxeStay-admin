'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api, formatMoney, getCurrency, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { AdminRoom, RoomUnit } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { NeedsBranch, PageHeader } from '@/components/AdminLayout';
import { ImageUpload } from '@/components/ImageUpload';
import { previewUrl } from '@/lib/images';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type RoomForm = {
  name: string;
  slug: string;
  description: string;
  pricePerNight: string;
  capacity: string;
  bedType: string;
  sizeSqm: string;
  imageUrl: string | null;
  gallery: string[];
  features: string;
  sortOrder: string;
  isActive: boolean;
};

const emptyForm: RoomForm = {
  name: '', slug: '', description: '', pricePerNight: '', capacity: '2', bedType: '', sizeSqm: '',
  imageUrl: null, gallery: [], features: '', sortOrder: '0', isActive: true,
};

const toForm = (r: AdminRoom): RoomForm => ({
  name: r.name, slug: r.slug, description: r.description, pricePerNight: String(r.pricePerNight), capacity: String(r.capacity),
  bedType: r.bedType ?? '', sizeSqm: r.sizeSqm ? String(r.sizeSqm) : '', imageUrl: r.imagePath, gallery: r.galleryPaths,
  features: r.features.join('\n'), sortOrder: String(r.sortOrder), isActive: r.isActive,
});

function RoomTypeDialog({ room, open, onOpenChange }: { room: AdminRoom | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [form, setForm] = useState<RoomForm>(room ? toForm(room) : emptyForm);
  const { toast } = useToast();
  const qc = useQueryClient();
  const set = <K extends keyof RoomForm>(k: K, v: RoomForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        description: form.description.trim(),
        pricePerNight: Number(form.pricePerNight),
        capacity: Number(form.capacity),
        bedType: form.bedType.trim() || null,
        sizeSqm: form.sizeSqm ? Number(form.sizeSqm) : null,
        imageUrl: form.imageUrl,
        gallery: form.gallery,
        features: form.features.split(/\n|,/).map((s) => s.trim()).filter(Boolean),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      };
      return room
        ? api(`/api/admin/rooms/${room.id}`, { method: 'PATCH', ...json(body) })
        : api('/api/admin/rooms', { method: 'POST', ...json(body) });
    },
    onSuccess: () => {
      toast({ title: room ? 'Room type saved' : 'Room type created', description: room ? undefined : 'Now add the room numbers for this type.' });
      qc.invalidateQueries({ queryKey: ['admin-rooms'] });
      onOpenChange(false);
    },
    onError: (err) => toast({ title: 'Could not save', description: errorMessage(err), variant: 'destructive' }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{room ? `Edit ${room.name}` : 'New room type'}</DialogTitle>
          <DialogDescription>A room type is what guests book (e.g. “Deluxe King”). Individual room numbers are added separately.</DialogDescription>
        </DialogHeader>
        <form
          id="room-form"
          className="grid gap-5 md:grid-cols-[1fr_240px]"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.imageUrl) return toast({ title: 'Add a main photo', variant: 'destructive' });
            save.mutate();
          }}
        >
          <div className="grid gap-4">
            <div className="grid gap-2"><Label htmlFor="r-name">Name</Label><Input id="r-name" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} required /></div>
            <div className="grid gap-2"><Label htmlFor="r-desc">Description</Label><Textarea id="r-desc" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} minLength={10} maxLength={2000} required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label htmlFor="r-price">Price per night ({getCurrency()})</Label><Input id="r-price" type="number" min="0.01" step="0.01" inputMode="decimal" value={form.pricePerNight} onChange={(e) => set('pricePerNight', e.target.value)} required /></div>
              <div className="grid gap-2"><Label htmlFor="r-cap">Max guests</Label><Input id="r-cap" type="number" min="1" max="20" value={form.capacity} onChange={(e) => set('capacity', e.target.value)} required /></div>
              <div className="grid gap-2"><Label htmlFor="r-bed">Bed type</Label><Input id="r-bed" value={form.bedType} onChange={(e) => set('bedType', e.target.value)} maxLength={60} placeholder="1 King bed" /></div>
              <div className="grid gap-2"><Label htmlFor="r-size">Size (m²)</Label><Input id="r-size" type="number" min="1" value={form.sizeSqm} onChange={(e) => set('sizeSqm', e.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label htmlFor="r-feat">Features <span className="font-normal text-muted-foreground">(one per line)</span></Label><Textarea id="r-feat" rows={4} value={form.features} onChange={(e) => set('features', e.target.value)} placeholder={'Free Wi-Fi\nCity view\nRain shower'} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label htmlFor="r-slug">URL slug <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="r-slug" value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="auto from name" /></div>
              <div className="grid gap-2"><Label htmlFor="r-sort">Display order</Label><Input id="r-sort" type="number" min="0" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></div>
            </div>
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm"><span><span className="font-medium">Bookable</span><span className="block text-muted-foreground">Hidden room types can’t be booked online.</span></span><Switch checked={form.isActive} onCheckedChange={(v) => set('isActive', v)} /></label>
          </div>
          <div className="space-y-4">
            <div className="grid gap-2"><Label>Main photo</Label><ImageUpload value={form.imageUrl} onChange={(p) => set('imageUrl', p)} allowClear={false} /></div>
            <div className="grid gap-2">
              <Label>Gallery</Label>
              <div className="grid grid-cols-2 gap-2">
                {form.gallery.map((g, i) => (
                  <ImageUpload key={g + i} value={g} aspect="aspect-square" onChange={(p) => set('gallery', p ? form.gallery.map((x, j) => (j === i ? p : x)) : form.gallery.filter((_, j) => j !== i))} />
                ))}
                {form.gallery.length < 10 && <ImageUpload value={null} aspect="aspect-square" label="Add" onChange={(p) => p && set('gallery', [...form.gallery, p])} />}
              </div>
            </div>
          </div>
        </form>
        <DialogFooter><Button type="submit" form="room-form" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save room type'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UnitsEditor({ room }: { room: AdminRoom }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [mode, setMode] = useState<'none' | 'single' | 'range'>('none');
  const [number, setNumber] = useState('');
  const [floor, setFloor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-rooms'] });
    qc.invalidateQueries({ queryKey: ['board'] });
  };
  const fail = (title: string) => (err: unknown) => toast({ title, description: errorMessage(err), variant: 'destructive' });

  const addOne = useMutation({
    mutationFn: () => api('/api/admin/units', { method: 'POST', ...json({ roomId: room.id, number: number.trim(), floor: floor.trim() || null }) }),
    onSuccess: () => { setNumber(''); refresh(); },
    onError: fail('Could not add room'),
  });
  const addRange = useMutation({
    mutationFn: () => api<{ created: number }>('/api/admin/units/bulk', { method: 'POST', ...json({ roomId: room.id, from: Number(from), to: Number(to), floor: floor.trim() || null }) }),
    onSuccess: (r) => { toast({ title: `Added ${r.created} rooms` }); setMode('none'); refresh(); },
    onError: fail('Could not add rooms'),
  });
  const remove = useMutation({
    mutationFn: (u: RoomUnit) => api(`/api/admin/units/${u.id}`, { method: 'DELETE' }),
    onSuccess: refresh,
    onError: fail('Could not delete room'),
  });

  return (
    <div className="border-t p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Room numbers <span className="font-normal text-muted-foreground">· {room.totalUnits} sellable of {room.unitCount}</span></p>
        <div className="flex gap-2">
          <Button size="sm" variant={mode === 'single' ? 'secondary' : 'outline'} onClick={() => setMode(mode === 'single' ? 'none' : 'single')}>Add room</Button>
          <Button size="sm" variant={mode === 'range' ? 'secondary' : 'outline'} onClick={() => setMode(mode === 'range' ? 'none' : 'range')}>Add a range</Button>
        </div>
      </div>

      {mode === 'single' && (
        <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); addOne.mutate(); }}>
          <div className="grid gap-1"><Label htmlFor={`n-${room.id}`} className="text-xs">Number</Label><Input id={`n-${room.id}`} className="w-28" value={number} onChange={(e) => setNumber(e.target.value)} required maxLength={20} /></div>
          <div className="grid gap-1"><Label htmlFor={`f-${room.id}`} className="text-xs">Floor</Label><Input id={`f-${room.id}`} className="w-20" value={floor} onChange={(e) => setFloor(e.target.value)} maxLength={20} /></div>
          <Button size="sm" type="submit" disabled={addOne.isPending}>Add</Button>
        </form>
      )}
      {mode === 'range' && (
        <form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); addRange.mutate(); }}>
          <div className="grid gap-1"><Label htmlFor={`from-${room.id}`} className="text-xs">From</Label><Input id={`from-${room.id}`} type="number" min="1" className="w-24" value={from} onChange={(e) => setFrom(e.target.value)} required placeholder="301" /></div>
          <div className="grid gap-1"><Label htmlFor={`to-${room.id}`} className="text-xs">To</Label><Input id={`to-${room.id}`} type="number" min="1" className="w-24" value={to} onChange={(e) => setTo(e.target.value)} required placeholder="310" /></div>
          <div className="grid gap-1"><Label htmlFor={`rf-${room.id}`} className="text-xs">Floor</Label><Input id={`rf-${room.id}`} className="w-20" value={floor} onChange={(e) => setFloor(e.target.value)} maxLength={20} /></div>
          <Button size="sm" type="submit" disabled={addRange.isPending}>Create rooms</Button>
        </form>
      )}

      {room.units.length ? (
        <ul className="flex flex-wrap gap-2">
          {room.units.map((u) => (
            <li key={u.id} className={cn('group inline-flex items-center gap-1 rounded-md border py-1 pl-2.5 pr-1 text-sm tabular-nums', u.status === 'OUT_OF_SERVICE' && 'border-dashed text-muted-foreground line-through')} title={u.status === 'OUT_OF_SERVICE' ? 'Out of service' : u.floor ? `Floor ${u.floor}` : undefined}>
              {u.number}
              <button
                type="button"
                className="rounded p-1 text-muted-foreground opacity-60 hover:bg-muted hover:text-destructive group-hover:opacity-100"
                aria-label={`Delete room ${u.number}`}
                onClick={() => { if (window.confirm(`Delete room ${u.number}? Rooms with booking history can only be taken out of service.`)) remove.mutate(u); }}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-amber-700 dark:text-amber-300">No room numbers yet, so this type can’t be booked. Add at least one.</p>
      )}
    </div>
  );
}

function RoomTypes() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AdminRoom | null>(null);
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['admin-rooms'], queryFn: () => api<{ rooms: AdminRoom[] }>('/api/admin/rooms').then((r) => r.rooms) });

  const remove = useMutation({
    mutationFn: (r: AdminRoom) => api(`/api/admin/rooms/${r.id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-rooms'] }),
    onError: (err) => toast({ title: 'Could not delete', description: errorMessage(err), variant: 'destructive' }),
  });
  const toggle = useMutation({
    mutationFn: (r: AdminRoom) => api(`/api/admin/rooms/${r.id}`, { method: 'PATCH', ...json({ isActive: !r.isActive }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-rooms'] }),
    onError: (err) => toast({ title: 'Could not update', description: errorMessage(err), variant: 'destructive' }),
  });

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Set up the room types guests can book, and the physical room numbers behind each type."
        actions={<Button className="gap-2" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" />New room type</Button>}
      />

      {isLoading ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : !data?.length ? (
        <Card><CardContent className="py-16 text-center"><BedDouble className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">No room types yet</p><p className="mt-1 text-sm text-muted-foreground">Create your first room type to start taking bookings.</p></CardContent></Card>
      ) : (
        <div className="space-y-5">
          {data.map((r) => (
            <Card key={r.id} className={cn('overflow-hidden', !r.isActive && 'opacity-75')}>
              <div className="grid md:grid-cols-[220px_1fr]">
                <img src={previewUrl(r.imagePath) ?? r.imageUrl} alt="" className="h-40 w-full object-cover md:h-full" />
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3 p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold">{r.name}</h2>
                        {!r.isActive && <Badge variant="secondary">Hidden</Badge>}
                      </div>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground tabular-nums">{formatMoney(r.pricePerNight)} / night</span>
                        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{r.capacity}</span>
                        {r.bedType && <span>{r.bedType}</span>}
                        <span>{r.bookingCount} bookings</span>
                      </p>
                      <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-muted-foreground">{r.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 text-sm text-muted-foreground">Bookable<Switch checked={r.isActive} onCheckedChange={() => toggle.mutate(r)} aria-label={`${r.name} bookable`} /></label>
                      <Button size="icon" variant="ghost" onClick={() => { setEditing(r); setOpen(true); }} aria-label={`Edit ${r.name}`}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${r.name}`} onClick={() => { if (window.confirm(`Delete the room type “${r.name}”?`)) remove.mutate(r); }}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <UnitsEditor room={r} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {open && <RoomTypeDialog key={editing?.id ?? 'new'} room={editing} open={open} onOpenChange={setOpen} />}
    </>
  );
}

const Rooms = () => (
  <NeedsBranch what="rooms">
    <RoomTypes />
  </NeedsBranch>
);

export default Rooms;
