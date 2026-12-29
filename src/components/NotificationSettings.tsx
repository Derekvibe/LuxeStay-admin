'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { NotificationCategory, NotificationPrefs } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';

type PrefsResponse = {
  preferences: NotificationPrefs;
  categories: { id: NotificationCategory; label: string; description: string }[];
};
const key = ['notifications', 'preferences'] as const;

/** Which notifications this person gets, by email and in the app. */
export function NotificationSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => api<PrefsResponse>('/api/notifications/preferences') });

  const save = useMutation({
    mutationFn: (change: Partial<Record<NotificationCategory, { email?: boolean; inApp?: boolean }>>) =>
      api<{ preferences: NotificationPrefs }>('/api/notifications/preferences', { method: 'PATCH', ...json(change) }),
    onMutate: async (change) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<PrefsResponse>(key);
      if (before) {
        const next = { ...before.preferences };
        for (const [c, v] of Object.entries(change) as [NotificationCategory, { email?: boolean; inApp?: boolean }][]) {
          next[c] = { ...next[c], ...v };
        }
        qc.setQueryData<PrefsResponse>(key, { ...before, preferences: next });
      }
      return { before };
    },
    onError: (e, _c, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
      toast({ title: 'Could not save', description: errorMessage(e), variant: 'destructive' });
    },
    onSuccess: (r) => qc.setQueryData<PrefsResponse>(key, (old) => (old ? { ...old, preferences: r.preferences } : old)),
  });

  const staff = user?.role === 'STAFF';

  return (
    <Card id="notifications" className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="text-base">Notifications</CardTitle>
        <CardDescription>
          {staff
            ? 'What you’re told about while you’re on shift, for the work your duties cover.'
            : 'What you’re told about for your branch. Guests always get their own confirmations by email.'}{' '}
          Emails go to {user?.email}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading || !data ? (
          <Skeleton className="h-40" />
        ) : (
          <div className="divide-y rounded-md border">
            <div className="grid grid-cols-[1fr_72px_72px] items-center gap-2 bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground">
              <span>Category</span>
              <span className="text-center">In the app</span>
              <span className="text-center">Email</span>
            </div>
            {data.categories.map((c) => {
              const p = data.preferences[c.id];
              return (
                <div key={c.id} className="grid grid-cols-[1fr_72px_72px] items-center gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{c.label}</p>
                    <p className="text-xs text-muted-foreground">{c.description}</p>
                  </div>
                  <div className="flex justify-center">
                    <Switch
                      checked={p.inApp}
                      onCheckedChange={(v) => save.mutate({ [c.id]: { inApp: v } })}
                      aria-label={`${c.label} in the app`}
                    />
                  </div>
                  <div className="flex justify-center">
                    <Switch
                      checked={p.email}
                      onCheckedChange={(v) => save.mutate({ [c.id]: { email: v } })}
                      aria-label={`${c.label} by email`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
