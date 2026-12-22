'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { HotelSettings } from '@/lib/types';
import { applyBrand } from '@/lib/brand';
import { useToast } from '@/hooks/use-toast';
import { settingsQueryKey } from '@/contexts/SettingsContext';
import { PageHeader } from '@/components/AdminLayout';
import { ImageUpload } from '@/components/ImageUpload';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';

type Form = {
  name: string; tagline: string; description: string; logoUrl: string | null; heroImageUrl: string | null;
  primaryColor: string; accentColor: string; email: string;
  amenities: { name: string; imageUrl: string | null }[];
  facebook: string; instagram: string; x: string;
  payAtHotelEnabled: boolean; onlinePaymentsEnabled: boolean;
};

const fromSettings = (s: HotelSettings): Form => ({
  name: s.name, tagline: s.tagline ?? '', description: s.description ?? '', logoUrl: s.logoPath, heroImageUrl: s.heroImagePath,
  primaryColor: s.primaryColor, accentColor: s.accentColor, email: s.email ?? '',
  amenities: s.amenities.map((a) => ({ name: a.name, imageUrl: a.imagePath })),
  facebook: s.socialLinks.facebook ?? '', instagram: s.socialLinks.instagram ?? '', x: s.socialLinks.x ?? '',
  payAtHotelEnabled: s.payments.payAtHotel, onlinePaymentsEnabled: s.payments.onlineEnabledInSettings,
});

const HEX = /^#[0-9a-fA-F]{6}$/;

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label} picker`} value={HEX.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-10 w-12 cursor-pointer rounded-md border bg-background p-1" />
        <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} pattern="#[0-9a-fA-F]{6}" maxLength={7} className="font-mono uppercase" required />
      </div>
    </div>
  );
}

const Settings = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin-settings'], queryFn: () => api<{ settings: HotelSettings }>('/api/admin/settings').then((r) => r.settings) });
  // Unsaved edits; until the first change the form shows what's saved.
  const [edits, setF] = useState<Form | null>(null);
  const f = edits ?? (data ? fromSettings(data) : null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setF((s) => {
      const base = s ?? (data ? fromSettings(data) : null);
      return base ? { ...base, [k]: v } : base;
    });

  // Live preview of brand colours across the console.
  useEffect(() => {
    if (f && HEX.test(f.primaryColor) && HEX.test(f.accentColor)) applyBrand(f.primaryColor, f.accentColor);
  }, [f?.primaryColor, f?.accentColor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    const s = qc.getQueryData<HotelSettings>(settingsQueryKey);
    if (s) applyBrand(s.primaryColor, s.accentColor);
  }, [qc]);

  const save = useMutation({
    mutationFn: (form: Form) => {
      const socialLinks = Object.fromEntries((['facebook', 'instagram', 'x'] as const).filter((k) => form[k].trim()).map((k) => [k, form[k].trim()]));
      return api<{ settings: HotelSettings }>('/api/admin/settings', {
        method: 'PATCH',
        ...json({
          name: form.name.trim(), tagline: form.tagline.trim() || null, description: form.description.trim() || null,
          logoUrl: form.logoUrl, heroImageUrl: form.heroImageUrl,
          primaryColor: form.primaryColor.toUpperCase(), accentColor: form.accentColor.toUpperCase(),
          email: form.email.trim() || null,
          amenities: form.amenities.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), ...(a.imageUrl ? { imageUrl: a.imageUrl } : {}) })),
          socialLinks,
          payAtHotelEnabled: form.payAtHotelEnabled, onlinePaymentsEnabled: form.onlinePaymentsEnabled,
        }),
      });
    },
    onSuccess: (r) => {
      qc.setQueryData(['admin-settings'], r.settings);
      setF(null); // show what the server saved
      qc.invalidateQueries({ queryKey: settingsQueryKey });
      toast({ title: 'Settings saved', description: 'The website and app pick up the changes on their next load.' });
    },
    onError: (err) => toast({ title: 'Could not save settings', description: errorMessage(err), variant: 'destructive' }),
  });

  if (isLoading || !f || !data) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>;

  const provider = data.payments.provider;

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(f); }}>
      <PageHeader
        title="Brand & payments"
        description="Shared by every branch: your name, look, facilities and how guests can pay. Addresses, times, currency and policies are set per branch on the Branches page."
        actions={<Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save changes'}</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle className="text-base">Brand</CardTitle><CardDescription>Name, look and feel.</CardDescription></CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2"><Label htmlFor="name">Company / hotel name</Label><Input id="name" value={f.name} onChange={(e) => set('name', e.target.value)} minLength={2} maxLength={80} required /></div>
                <div className="grid gap-2"><Label htmlFor="tagline">Tagline</Label><Input id="tagline" value={f.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={120} placeholder="Shown as the homepage headline" /></div>
              </div>
              <div className="grid gap-2"><Label htmlFor="desc">About the hotel</Label><Textarea id="desc" rows={6} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={3000} /></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ColorField id="primary" label="Primary colour" value={f.primaryColor} onChange={(v) => set('primaryColor', v)} />
                <ColorField id="accent" label="Accent colour" value={f.accentColor} onChange={(v) => set('accentColor', v)} />
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-lg border p-4" aria-label="Colour preview">
                <Button type="button" size="sm">Primary button</Button>
                <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">Accent badge</span>
                <span className="text-sm text-primary underline underline-offset-4">Link text</span>
                <span className="text-xs text-muted-foreground">Text colours are picked automatically for contrast.</span>
              </div>
            </div>
            <div className="grid content-start gap-4">
              <div className="grid gap-2"><Label>Logo</Label><ImageUpload value={f.logoUrl} onChange={(p) => set('logoUrl', p)} aspect="aspect-[3/1]" /></div>
              <div className="grid gap-2"><Label>Homepage photo</Label><ImageUpload value={f.heroImageUrl} onChange={(p) => set('heroImageUrl', p)} aspect="aspect-video" /></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Contact & social</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2"><Label htmlFor="email">Main email</Label><Input id="email" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /><p className="text-xs text-muted-foreground">Each branch can also have its own email and phone.</p></div>
            <div className="grid gap-4 sm:grid-cols-3">
              {(['instagram', 'facebook', 'x'] as const).map((k) => (
                <div key={k} className="grid gap-2"><Label htmlFor={k} className="capitalize">{k === 'x' ? 'X (Twitter)' : k}</Label><Input id={k} type="url" value={f[k]} onChange={(e) => set(k, e.target.value)} placeholder="https://…" /></div>
              ))}
            </div>
          </CardContent>
        </Card>


        <Card>
          <CardHeader><CardTitle className="text-base">Payments</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <label className="flex items-center justify-between gap-4 rounded-lg border p-4 text-sm">
              <span><span className="font-medium">Pay at the hotel</span><span className="block text-muted-foreground">Bookings are confirmed straight away; the guest pays on arrival.</span></span>
              <Switch checked={f.payAtHotelEnabled} onCheckedChange={(v) => set('payAtHotelEnabled', v)} />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-lg border p-4 text-sm">
              <span>
                <span className="font-medium">Online payments</span>
                <span className="block text-muted-foreground">
                  {provider === 'none' ? 'No payment provider is connected on the server yet.' : `Provider: ${provider}. Rooms are held for ${data.payments.holdMinutes} minutes while guests pay.`}
                </span>
              </span>
              <Switch checked={f.onlinePaymentsEnabled} onCheckedChange={(v) => set('onlinePaymentsEnabled', v)} />
            </label>
            {data.payments.testMode && (
              <p className="flex gap-2 rounded-lg border border-dashed border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />Test mode: payments are simulated and no money moves. Connect a real provider before going live.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div><CardTitle className="text-base">Facilities</CardTitle><CardDescription>Shown on the homepage and About page (up to 12).</CardDescription></div>
            <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={f.amenities.length >= 12} onClick={() => set('amenities', [...f.amenities, { name: '', imageUrl: null }])}><Plus className="h-3.5 w-3.5" />Add</Button>
          </CardHeader>
          <CardContent>
            {f.amenities.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {f.amenities.map((a, i) => (
                  <li key={i} className="space-y-2 rounded-lg border p-3">
                    <ImageUpload value={a.imageUrl} aspect="aspect-video" onChange={(p) => set('amenities', f.amenities.map((x, j) => (j === i ? { ...x, imageUrl: p } : x)))} />
                    <div className="flex gap-2">
                      <Input aria-label="Facility name" value={a.name} maxLength={60} placeholder="Pool, Spa, Gym…" onChange={(e) => set('amenities', f.amenities.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                      <Button type="button" size="icon" variant="ghost" aria-label="Remove facility" onClick={() => set('amenities', f.amenities.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No facilities listed.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="sticky bottom-4 mt-6 flex justify-end">
        <Button type="submit" size="lg" className="shadow-lg" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save changes'}</Button>
      </div>
    </form>
  );
};

export default Settings;
