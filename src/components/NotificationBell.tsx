'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, BedDouble, Bell, CheckCheck, UtensilsCrossed, Wine } from 'lucide-react';
import { api, json } from '@/lib/api';
import { minutesAgo, formatDateTime } from '@/lib/format';
import type { AppNotification, NotificationCategory } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const ICONS: Record<NotificationCategory, typeof Bell> = {
  bookings: BedDouble,
  orders: UtensilsCrossed,
  reservations: Wine,
  alerts: AlertTriangle,
};

const countKey = ['notifications', 'count'] as const;
const listKey = ['notifications', 'list'] as const;

const when = (iso: string) => (Date.now() - new Date(iso).getTime() < 24 * 3600_000 ? minutesAgo(iso) : formatDateTime(iso));

/**
 * The bell in the console and staff dashboard header: new bookings, orders,
 * reservations and alerts for this person. Checks for new ones every 30 seconds
 * while the page is open. Which ones arrive (and which also come by email) is
 * set under Your account → Notifications.
 */
export function NotificationBell({ accountPath }: { accountPath: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { data: count } = useQuery({
    queryKey: countKey,
    queryFn: () => api<{ unread: number }>('/api/notifications/unread-count'),
    refetchInterval: 30_000,
  });
  const { data: list, isLoading } = useQuery({
    queryKey: listKey,
    queryFn: () => api<{ notifications: AppNotification[]; unread: number }>('/api/notifications?limit=20'),
    enabled: open,
    refetchInterval: open ? 30_000 : false,
  });

  const refresh = (unread: number) => {
    qc.setQueryData(countKey, { unread });
    void qc.invalidateQueries({ queryKey: listKey });
  };
  const markRead = useMutation({
    mutationFn: (id: string) => api<{ unread: number }>(`/api/notifications/${id}/read`, { method: 'POST', ...json({}) }),
    onSuccess: (r) => refresh(r.unread),
  });
  const markAll = useMutation({
    mutationFn: () => api<{ unread: number }>('/api/notifications/read-all', { method: 'POST', ...json({}) }),
    onSuccess: (r) => refresh(r.unread),
  });

  const unread = count?.unread ?? 0;
  const items = list?.notifications ?? [];

  const openItem = (n: AppNotification) => {
    if (!n.read) markRead.mutate(n.id);
    setOpen(false);
    if (n.link) router.push(n.link);
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) void qc.invalidateQueries({ queryKey: listKey });
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[360px] max-w-[calc(100vw-1rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2 text-xs"
            disabled={!unread || markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </Button>
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {isLoading && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</p>}
          {!isLoading && !items.length && (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">You’re all caught up.</p>
          )}
          <ul>
            {items.map((n) => {
              const Icon = ICONS[n.category] ?? Bell;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={cn(
                      'flex w-full gap-3 border-b px-4 py-3 text-left transition-colors last:border-0 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none',
                      !n.read && 'bg-primary/5',
                    )}
                  >
                    <Icon
                      className={cn('mt-0.5 h-4 w-4 shrink-0', n.category === 'alerts' ? 'text-amber-600' : 'text-muted-foreground')}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm leading-snug', !n.read && 'font-semibold')}>{n.title}</span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-muted-foreground">{when(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="border-t px-4 py-2 text-center">
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              setOpen(false);
              router.push(`${accountPath}#notifications`);
            }}
          >
            Choose what you’re told about
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
