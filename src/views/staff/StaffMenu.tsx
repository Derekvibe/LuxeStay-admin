'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useStaff } from './context';

type KitchenMenu = { id: string; name: string; isActive: boolean; items: { id: string; name: string; isAvailable: boolean }[] }[];

/** Kitchen: mark dishes sold out (and back) so guests can't order them. */
const StaffMenu = () => {
  const { onShift } = useStaff();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['staff-menu'],
    queryFn: () => api<{ categories: KitchenMenu }>('/api/staff/menu').then((r) => r.categories),
  });
  const toggle = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) => api(`/api/staff/menu/items/${id}`, { method: 'PATCH', ...json({ isAvailable }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['staff-menu'] }),
    onError: (e) => toast({ title: 'Could not update the dish', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Menu</h1>
      <p className="mb-5 text-sm text-muted-foreground">Switch a dish off when it runs out. Guests can’t order it until you switch it back on.</p>
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data?.map((c) => (
            <Card key={c.id} className={c.isActive ? undefined : 'opacity-70'}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{c.name}{!c.isActive && <span className="ml-2 text-xs font-normal text-muted-foreground">(hidden by manager)</span>}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y">
                  {c.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-3 px-6 py-2.5 text-sm">
                      <span className={i.isAvailable ? undefined : 'text-muted-foreground line-through'}>{i.name}</span>
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        {i.isAvailable ? 'Available' : 'Sold out'}
                        <Switch
                          checked={i.isAvailable}
                          disabled={!onShift || toggle.isPending}
                          onCheckedChange={(v) => toggle.mutate({ id: i.id, isAvailable: v })}
                          aria-label={`${i.name} available`}
                        />
                      </label>
                    </li>
                  ))}
                  {!c.items.length && <li className="px-6 py-3 text-sm text-muted-foreground">No dishes in this section.</li>}
                </ul>
              </CardContent>
            </Card>
          ))}
          {!data?.length && <p className="text-sm text-muted-foreground">Your manager hasn’t set up the menu yet.</p>}
        </div>
      )}
    </>
  );
};

export default StaffMenu;
