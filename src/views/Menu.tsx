'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import { api, formatMoney, getCurrency, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { MenuCategory, MenuItem } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { NeedsBranch, PageHeader } from '@/components/AdminLayout';
import { ImageUpload } from '@/components/ImageUpload';
import { previewUrl } from '@/lib/images';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const KEY = ['admin-menu'];

function ItemDialog({ item, categories, defaultCategory, onClose }: { item: MenuItem | null; categories: MenuCategory[]; defaultCategory: string; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({
    categoryId: item?.categoryId ?? defaultCategory,
    name: item?.name ?? '',
    description: item?.description ?? '',
    price: item ? String(item.price) : '',
    imageUrl: item?.imagePath ?? null,
    tags: item?.tags.join(', ') ?? '',
    prepMinutes: item?.prepMinutes ? String(item.prepMinutes) : '20',
    isAvailable: item?.isAvailable ?? true,
    sortOrder: item ? String(item.sortOrder) : '0',
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        categoryId: f.categoryId,
        name: f.name.trim(),
        description: f.description.trim() || null,
        price: Number(f.price),
        imageUrl: f.imageUrl,
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
        prepMinutes: f.prepMinutes ? Number(f.prepMinutes) : null,
        isAvailable: f.isAvailable,
        sortOrder: Number(f.sortOrder) || 0,
      };
      return item ? api(`/api/admin/menu/items/${item.id}`, { method: 'PATCH', ...json(body) }) : api('/api/admin/menu/items', { method: 'POST', ...json(body) });
    },
    onSuccess: () => {
      toast({ title: item ? 'Item saved' : 'Item added' });
      qc.invalidateQueries({ queryKey: KEY });
      onClose();
    },
    onError: (err) => toast({ title: 'Could not save', description: errorMessage(err), variant: 'destructive' }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>{item ? `Edit ${item.name}` : 'New menu item'}</DialogTitle><DialogDescription>Guests see this on the website and app menu.</DialogDescription></DialogHeader>
        <form id="item-form" className="grid gap-5 sm:grid-cols-[1fr_200px]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid gap-4">
            <div className="grid gap-2"><Label htmlFor="i-name">Name</Label><Input id="i-name" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={80} required /></div>
            <div className="grid gap-2"><Label htmlFor="i-desc">Description</Label><Textarea id="i-desc" rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={500} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2"><Label htmlFor="i-price">Price ({getCurrency()})</Label><Input id="i-price" type="number" min="0.01" step="0.01" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} required /></div>
              <div className="grid gap-2"><Label htmlFor="i-prep">Prep time (min)</Label><Input id="i-prep" type="number" min="1" max="240" value={f.prepMinutes} onChange={(e) => set('prepMinutes', e.target.value)} /></div>
            </div>
            <div className="grid gap-2">
              <Label>Section</Label>
              <Select value={f.categoryId} onValueChange={(v) => set('categoryId', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-2"><Label htmlFor="i-tags">Tags <span className="font-normal text-muted-foreground">(comma separated)</span></Label><Input id="i-tags" value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="Vegetarian, Spicy" /></div>
            <label className="flex items-center justify-between rounded-lg border p-3 text-sm"><span className="font-medium">Available to order</span><Switch checked={f.isAvailable} onCheckedChange={(v) => set('isAvailable', v)} /></label>
          </div>
          <div className="grid content-start gap-2"><Label>Photo</Label><ImageUpload value={f.imageUrl} onChange={(p) => set('imageUrl', p)} aspect="aspect-square" /></div>
        </form>
        <DialogFooter><Button type="submit" form="item-form" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save item'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CategoryDialog({ category, onClose }: { category: MenuCategory | null; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(category?.sortOrder ?? 0));
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), description: description.trim() || null, isActive, sortOrder: Number(sortOrder) || 0 };
      return category ? api(`/api/admin/menu/categories/${category.id}`, { method: 'PATCH', ...json(body) }) : api('/api/admin/menu/categories', { method: 'POST', ...json(body) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); onClose(); },
    onError: (err) => toast({ title: 'Could not save', description: errorMessage(err), variant: 'destructive' }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{category ? 'Edit section' : 'New menu section'}</DialogTitle><DialogDescription>E.g. Breakfast, Mains, Drinks.</DialogDescription></DialogHeader>
        <form id="cat-form" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid gap-2"><Label htmlFor="c-name">Name</Label><Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required /></div>
          <div className="grid gap-2"><Label htmlFor="c-desc">Description</Label><Input id="c-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="Served 6:30 – 11:00" /></div>
          <div className="grid gap-2"><Label htmlFor="c-sort">Display order</Label><Input id="c-sort" type="number" min="0" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} /></div>
          <label className="flex items-center justify-between rounded-lg border p-3 text-sm"><span className="font-medium">Show on menu</span><Switch checked={isActive} onCheckedChange={setIsActive} /></label>
        </form>
        <DialogFooter><Button type="submit" form="cat-form" disabled={save.isPending}>Save</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MenuEditor() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: KEY, queryFn: () => api<{ categories: MenuCategory[] }>('/api/admin/menu').then((r) => r.categories) });
  const [item, setItem] = useState<{ item: MenuItem | null; categoryId: string } | null>(null);
  const [category, setCategory] = useState<{ category: MenuCategory | null } | null>(null);
  const fail = (title: string) => (err: unknown) => toast({ title, description: errorMessage(err), variant: 'destructive' });

  const toggle = useMutation({
    mutationFn: (i: MenuItem) => api(`/api/admin/menu/items/${i.id}`, { method: 'PATCH', ...json({ isAvailable: !i.isAvailable }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: fail('Could not update item'),
  });
  const removeItem = useMutation({
    mutationFn: (i: MenuItem) => api(`/api/admin/menu/items/${i.id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: fail('Could not delete item'),
  });
  const removeCategory = useMutation({
    mutationFn: (c: MenuCategory) => api(`/api/admin/menu/categories/${c.id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: fail('Could not delete section'),
  });

  return (
    <>
      <PageHeader
        title="Menu"
        description="This branch’s restaurant and room-service menu. Kitchen staff can mark dishes sold out from their dashboard."
        actions={<Button className="gap-2" onClick={() => setCategory({ category: null })}><Plus className="h-4 w-4" />New section</Button>}
      />

      {isLoading ? (
        <div className="space-y-4">{[0, 1].map((i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : !data?.length ? (
        <Card><CardContent className="py-16 text-center"><UtensilsCrossed className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">No menu yet</p><p className="mt-1 text-sm text-muted-foreground">Start by adding a section such as “Breakfast”.</p></CardContent></Card>
      ) : (
        <div className="space-y-6">
          {data.map((c) => (
            <Card key={c.id}>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold">{c.name}{!c.isActive && <Badge variant="secondary">Hidden</Badge>}</h2>
                  {c.description && <p className="text-sm text-muted-foreground">{c.description}</p>}
                </div>
                {(
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setItem({ item: null, categoryId: c.id })}><Plus className="h-3.5 w-3.5" />Item</Button>
                    <Button size="icon" variant="ghost" onClick={() => setCategory({ category: c })} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${c.name}`} onClick={() => { if (window.confirm(`Delete the section “${c.name}”?`)) removeCategory.mutate(c); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {c.items.length ? (
                  <ul className="divide-y border-t">
                    {c.items.map((i) => (
                      <li key={i.id} className="flex items-center gap-4 px-6 py-3">
                        {i.imagePath ? <img src={previewUrl(i.imagePath, 160)!} alt="" className="h-12 w-12 rounded-md object-cover" /> : <div className="h-12 w-12 rounded-md bg-muted" aria-hidden />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{i.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{[i.prepMinutes ? `${i.prepMinutes} min` : null, ...i.tags].filter(Boolean).join(' · ')}</p>
                        </div>
                        <p className="w-24 text-right tabular-nums">{formatMoney(i.price)}</p>
                        <label className="flex w-32 items-center justify-end gap-2 text-xs text-muted-foreground">
                          {i.isAvailable ? 'Available' : 'Sold out'}
                          <Switch checked={i.isAvailable} onCheckedChange={() => toggle.mutate(i)} aria-label={`${i.name} available`} />
                        </label>
                        {(
                          <div className="flex">
                            <Button size="icon" variant="ghost" onClick={() => setItem({ item: i, categoryId: c.id })} aria-label={`Edit ${i.name}`}><Pencil className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${i.name}`} onClick={() => { if (window.confirm(`Delete “${i.name}”?`)) removeItem.mutate(i); }}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="border-t px-6 py-6 text-sm text-muted-foreground">No items in this section.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {item && data && <ItemDialog key={item.item?.id ?? 'new'} item={item.item} categories={data} defaultCategory={item.categoryId} onClose={() => setItem(null)} />}
      {category && <CategoryDialog key={category.category?.id ?? 'new'} category={category.category} onClose={() => setCategory(null)} />}
    </>
  );
}

const Menu = () => (
  <NeedsBranch what="menu">
    <MenuEditor />
  </NeedsBranch>
);

export default Menu;
