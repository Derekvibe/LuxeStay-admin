'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Building2, MapPin, Pencil, Plus, Users } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Branch } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { branchesQueryKey, useBranch } from '@/contexts/BranchContext';
import { settingsQueryKey } from '@/contexts/SettingsContext';
import { useToast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/AdminLayout';
import { ImageUpload } from '@/components/ImageUpload';
import { Pill } from '@/components/StatusBadge';
import { previewUrl } from '@/lib/images';
import { useCities, useCountries, useStates } from '@/lib/places';
import { Combobox } from '@/components/Combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Form = {
  name: string; slug: string; country: string; state: string; city: string; timezone: string; currency: string; isActive: boolean; sortOrder: string;
  description: string; heroImageUrl: string | null; address: string; phone: string; email: string;
  checkInTime: string; checkOutTime: string; cancellationPolicy: string; roomServiceEnabled: boolean;
};

const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A new branch starts with no currency or time zone: they come from the country until set. */
const toForm = (b: Branch | null, defaultCountry: string): Form => ({
  name: b?.name ?? '', slug: b?.slug ?? '', country: b ? b.country ?? '' : defaultCountry, state: b?.state ?? '', city: b?.city ?? '',
  timezone: b?.timezone ?? '', currency: b?.currency ?? '',
  isActive: b?.isActive ?? true, sortOrder: String(b?.sortOrder ?? 0), description: b?.description ?? '', heroImageUrl: b?.heroImagePath ?? null,
  address: b?.address ?? '', phone: b?.phone ?? '', email: b?.email ?? '', checkInTime: b?.checkInTime ?? '14:00', checkOutTime: b?.checkOutTime ?? '11:00',
  cancellationPolicy: b?.cancellationPolicy ?? '', roomServiceEnabled: b?.roomServiceEnabled ?? true,
});

const zoneLabel = (z: string) => z.replace(/_/g, ' ');

function BranchDialog({ branch, defaultCountry, onClose }: { branch: Branch | null; defaultCountry: string; onClose: () => void }) {
  const { isOwner } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState<Form>(() => toForm(branch, defaultCountry));
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));

  const countries = useCountries();
  const country = countries.data?.find((c) => c.code === f.country);
  const states = useStates(country);
  const cities = useCities(country, f.state);
  const zones = country?.timezones ?? [];
  // Until chosen, a new branch uses the country's currency and (first) time zone.
  const currency = f.currency || (branch ? '' : country?.currency ?? '');
  const timezone = f.timezone || zones[0] || browserZone;

  const chooseCountry = (code: string) => {
    const c = countries.data?.find((x) => x.code === code);
    setF((s) => ({
      ...s,
      country: code,
      state: '',
      city: '',
      ...(branch || !c ? {} : { currency: c.currency, timezone: c.timezones[0] ?? s.timezone }),
    }));
  };
  const chooseState = (name: string) => setF((s) => (s.state === name ? s : { ...s, state: name, city: '' }));

  const save = useMutation({
    mutationFn: () => {
      const managerPart = {
        description: f.description.trim() || null,
        heroImageUrl: f.heroImageUrl,
        address: f.address.trim() || null,
        phone: f.phone.trim() || null,
        email: f.email.trim() || null,
        checkInTime: f.checkInTime,
        checkOutTime: f.checkOutTime,
        cancellationPolicy: f.cancellationPolicy.trim() || null,
        roomServiceEnabled: f.roomServiceEnabled,
      };
      const body = isOwner
        ? {
            ...managerPart,
            name: f.name.trim(),
            ...(f.slug.trim() ? { slug: f.slug.trim() } : {}),
            country: f.country || null,
            state: f.state.trim() || null,
            city: f.city.trim() || null,
            timezone: timezone.trim(),
            currency: currency.trim().toUpperCase(),
            isActive: f.isActive,
            sortOrder: Number(f.sortOrder) || 0,
          }
        : managerPart;
      return branch
        ? api(`/api/admin/branches/${branch.id}`, { method: 'PATCH', ...json(body) })
        : api('/api/admin/branches', { method: 'POST', ...json(body) });
    },
    onSuccess: () => {
      toast({ title: branch ? 'Branch saved' : 'Branch opened', description: branch ? undefined : 'Next: add a manager, rooms and a menu for it.' });
      qc.invalidateQueries({ queryKey: branchesQueryKey });
      qc.invalidateQueries({ queryKey: settingsQueryKey });
      onClose();
    },
    onError: (e) => toast({ title: 'Could not save', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{branch ? `Edit ${branch.name}` : 'Open a new branch'}</DialogTitle>
          <DialogDescription>
            {isOwner
              ? 'Everything here is specific to this location. Brand colours, logo and payment options are shared by all branches.'
              : `Details guests see for your branch. Name, location, currency and time zone are set by the owner${branch?.location ? ` (${branch.location})` : ''}.`}
          </DialogDescription>
        </DialogHeader>
        <form id="branch-form" className="grid gap-5 md:grid-cols-[1fr_240px]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid content-start gap-4">
            {isOwner && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2 sm:col-span-2"><Label htmlFor="b-name">Branch name</Label><Input id="b-name" value={f.name} onChange={(e) => set('name', e.target.value)} minLength={2} maxLength={80} required placeholder="Lekki, Airport, Rooftop…" /></div>
                </div>
                <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
                  <legend className="px-1 text-sm font-medium">Location</legend>
                  <div className="grid gap-2">
                    <Label htmlFor="b-country">Country</Label>
                    <Combobox
                      id="b-country"
                      value={f.country}
                      onChange={chooseCountry}
                      loading={countries.isLoading}
                      placeholder="Choose a country"
                      options={(countries.data ?? []).map((c) => ({ value: c.code, label: c.name, hint: c.currency }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="b-state">{f.country === 'NG' ? 'State' : 'State / region'}</Label>
                    {country?.hasStates ? (
                      <Combobox
                        id="b-state"
                        value={f.state}
                        onChange={chooseState}
                        loading={states.isLoading}
                        placeholder={f.country === 'NG' ? 'Choose a state' : 'Choose one'}
                        options={(states.data ?? []).map((st) => ({ value: st.name, label: st.name, hint: st.capital ?? undefined }))}
                      />
                    ) : (
                      <Input id="b-state" value={f.state} onChange={(e) => chooseState(e.target.value)} maxLength={80} disabled={!f.country} placeholder={f.country ? 'Type it' : 'Choose the country first'} />
                    )}
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor="b-city">City or area</Label>
                    <Combobox
                      id="b-city"
                      value={f.city}
                      onChange={(v) => set('city', v)}
                      allowCustom
                      loading={cities.isLoading && !!f.state}
                      placeholder={country?.hasStates && !f.state ? 'Choose the state first, or type the city' : 'Choose or type, e.g. Lekki'}
                      emptyText={country?.hasStates && f.state ? 'Type the name and press Enter' : 'Type the name'}
                      options={(cities.data ?? []).map((c) => ({ value: c.name, label: c.name, hint: c.capital ? 'Capital' : undefined }))}
                    />
                    <p className="text-xs text-muted-foreground">Pick from the list or type any place. Capitals don’t matter: “lekki” is saved as “Lekki”.</p>
                  </div>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="b-cur">Currency</Label>
                    <Input id="b-cur" value={currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} maxLength={3} className="uppercase" placeholder="USD" required />
                    {branch && country && currency && country.currency !== currency ? (
                      <p className="text-xs text-muted-foreground">
                        Hotels in {country.name} usually charge in {country.currency}.{' '}
                        <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => set('currency', country.currency)}>Use {country.currency}</button>{' '}
                        (doesn’t convert existing prices)
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">3-letter code. Changing it doesn’t convert existing prices.</p>
                    )}
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="b-tz">Time zone</Label>
                    {zones.length > 0 ? (
                      <Select value={timezone} onValueChange={(v) => set('timezone', v)}>
                        <SelectTrigger id="b-tz"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {[...new Set([...zones, timezone])].map((z) => (
                            <SelectItem key={z} value={z}>{zoneLabel(z)}{zones.includes(z) ? '' : ' (current)'}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input id="b-tz" value={timezone} onChange={(e) => set('timezone', e.target.value)} placeholder="Africa/Lagos" required />
                    )}
                    <p className="text-xs text-muted-foreground">Decides when “today” starts for arrivals.</p>
                  </div>
                  <div className="grid gap-2"><Label htmlFor="b-slug">Web address name <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="b-slug" value={f.slug} onChange={(e) => set('slug', e.target.value)} placeholder="auto from name" maxLength={60} /></div>
                  <div className="grid gap-2"><Label htmlFor="b-sort">Display order</Label><Input id="b-sort" type="number" min="0" value={f.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></div>
                </div>
                <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span><span className="font-medium">Open for bookings</span><span className="block text-muted-foreground">Closed branches are hidden from guests.</span></span>
                  <Switch checked={f.isActive} onCheckedChange={(v) => set('isActive', v)} />
                </label>
              </>
            )}
            <div className="grid gap-2"><Label htmlFor="b-desc">About this branch</Label><Textarea id="b-desc" rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={3000} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2"><Label htmlFor="b-phone">Phone</Label><Input id="b-phone" type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} maxLength={40} /></div>
              <div className="grid gap-2"><Label htmlFor="b-email">Email</Label><Input id="b-email" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label htmlFor="b-addr">Address</Label><Textarea id="b-addr" rows={2} value={f.address} onChange={(e) => set('address', e.target.value)} maxLength={300} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2"><Label htmlFor="b-in">Check-in from</Label><Input id="b-in" type="time" value={f.checkInTime} onChange={(e) => set('checkInTime', e.target.value)} required /></div>
              <div className="grid gap-2"><Label htmlFor="b-out">Check-out by</Label><Input id="b-out" type="time" value={f.checkOutTime} onChange={(e) => set('checkOutTime', e.target.value)} required /></div>
            </div>
            <div className="grid gap-2"><Label htmlFor="b-policy">Cancellation policy</Label><Textarea id="b-policy" rows={3} value={f.cancellationPolicy} onChange={(e) => set('cancellationPolicy', e.target.value)} maxLength={2000} /></div>
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm">
              <span><span className="font-medium">Room service</span><span className="block text-muted-foreground">Checked-in guests can order food to their room.</span></span>
              <Switch checked={f.roomServiceEnabled} onCheckedChange={(v) => set('roomServiceEnabled', v)} />
            </label>
          </div>
          <div className="grid content-start gap-2">
            <Label>Photo</Label>
            <ImageUpload value={f.heroImageUrl} onChange={(p) => set('heroImageUrl', p)} aspect="aspect-[4/3]" />
            <p className="text-xs text-muted-foreground">Shown when guests choose a location.</p>
          </div>
        </form>
        <DialogFooter><Button type="submit" form="branch-form" disabled={save.isPending}>{save.isPending ? 'Saving…' : branch ? 'Save' : 'Open branch'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const Branches = () => {
  const { isOwner } = useAuth();
  const { branches, isLoading, setBranchId } = useBranch();
  const [editing, setEditing] = useState<{ branch: Branch | null } | null>(null);

  return (
    <>
      <PageHeader
        title={isOwner ? 'Branches' : 'Branch details'}
        description={isOwner ? 'Each location has its own rooms, menu, staff, currency and time zone. Guests choose a location on the website and app.' : 'What guests see about your branch.'}
        actions={isOwner && <Button className="gap-2" onClick={() => setEditing({ branch: null })}><Plus className="h-4 w-4" />New branch</Button>}
      />
      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {branches.map((b) => (
            <Card key={b.id} className="overflow-hidden">
              <div className="grid sm:grid-cols-[180px_1fr]">
                {b.heroImagePath || b.heroImageUrl ? (
                  <img src={previewUrl(b.heroImagePath) ?? b.heroImageUrl ?? ''} alt="" className="h-36 w-full object-cover sm:h-full" />
                ) : (
                  <div className="grid h-36 place-items-center bg-muted sm:h-full"><Building2 className="h-8 w-8 text-muted-foreground" aria-hidden /></div>
                )}
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold">{b.name}</h2>
                      <p className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />{b.location ?? 'No location set'} · {b.currency} · {zoneLabel(b.timezone)}</p>
                    </div>
                    {!b.isActive && <Pill tone="warn">Closed</Pill>}
                  </div>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <li className="flex items-center gap-1.5"><BedDouble className="h-4 w-4" aria-hidden />{b.roomCount ?? 0} rooms</li>
                    <li className="flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden />{b.staffCount ?? 0} staff · {b.managerCount ?? 0} {b.managerCount === 1 ? 'manager' : 'managers'}</li>
                  </ul>
                  <p className="text-sm text-muted-foreground">Check-in {b.checkInTime} · check-out {b.checkOutTime} · room service {b.roomServiceEnabled ? 'on' : 'off'}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing({ branch: b })}><Pencil className="h-3.5 w-3.5" />Edit</Button>
                    {isOwner && branches.length > 1 && <Button size="sm" variant="ghost" onClick={() => setBranchId(b.id)}>Work in this branch</Button>}
                  </div>
                </CardContent>
              </div>
            </Card>
          ))}
        </div>
      )}
      {editing && (
        <BranchDialog
          key={editing.branch?.id ?? 'new'}
          branch={editing.branch}
          defaultCountry={branches.find((b) => b.country)?.country ?? 'NG'}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
};

export default Branches;
