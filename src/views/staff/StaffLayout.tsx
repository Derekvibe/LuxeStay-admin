'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NavLink, Redirect } from '@/lib/nav';
import { usePathname } from 'next/navigation';
import { BarChart3, BedDouble, ClipboardList, ConciergeBell, LogOut, Play, Square, UserCircle, UtensilsCrossed, Wine } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { unlockSound } from '@/lib/alerts';
import type { Duty, Shift } from '@/lib/types';
import { DUTY_LABELS } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useToast } from '@/hooks/use-toast';
import { FullPageSpinner } from '@/components/AdminLayout';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationBell } from '@/components/NotificationBell';
import { hours } from '@/components/team/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { StaffCtx, staffMeKey, type StaffContext, type StaffMe } from './context';

const TABS: { to: string; label: string; icon: typeof ClipboardList; duties: Duty[] }[] = [
  { to: '/staff/orders', label: 'Orders', icon: ClipboardList, duties: ['ROOM_SERVICE', 'KITCHEN', 'RECEPTION'] },
  { to: '/staff/lounge', label: 'Lounge', icon: Wine, duties: ['HOST', 'RECEPTION', 'ROOM_SERVICE'] },
  { to: '/staff/desk', label: 'Front desk', icon: ConciergeBell, duties: ['RECEPTION'] },
  { to: '/staff/rooms', label: 'Rooms', icon: BedDouble, duties: ['RECEPTION', 'HOUSEKEEPING'] },
  { to: '/staff/menu', label: 'Menu', icon: UtensilsCrossed, duties: ['KITCHEN'] },
  { to: '/staff/me', label: 'My stats', icon: BarChart3, duties: [] },
];

export const tabsFor = (duties: Duty[]) => TABS.filter((t) => !t.duties.length || t.duties.some((d) => duties.includes(d)));

/** Staff dashboard shell: one branch, clock in/out, and only the screens their duties need. */
export function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const { settings } = useSettings();
  const { toast } = useToast();
  const qc = useQueryClient();
  const pathname = usePathname();

  const isStaff = user?.role === 'STAFF' && !user.mustChangePassword;
  const { data: me, isLoading: meLoading } = useQuery({
    queryKey: staffMeKey,
    queryFn: () => api<StaffMe>('/api/staff/me'),
    enabled: isStaff,
    refetchInterval: 60_000,
  });

  const shift = useMutation({
    mutationFn: (action: 'start' | 'end') => api<{ shift: Shift }>(`/api/staff/shift/${action}`, { method: 'POST', ...json({}) }),
    onSuccess: (r, action) => {
      toast({
        title: action === 'start' ? 'Shift started' : 'Shift ended',
        description: action === 'start' ? 'You’ll hear a chime when a new order comes in.' : `You worked ${hours(r.shift.minutes)}. Orders you hadn’t picked up went back to the team.`,
      });
      void qc.invalidateQueries();
    },
    onError: (e) => toast({ title: 'Could not update your shift', description: errorMessage(e), variant: 'destructive' }),
  });

  if (isLoading) return <FullPageSpinner />;
  if (!user) return <Redirect to={`/login?from=${encodeURIComponent(pathname ?? '/staff')}`} />;
  if (user.mustChangePassword) return <Redirect to="/change-password" />;
  if (user.role !== 'STAFF') return <Redirect to="/" />;
  if (meLoading || !me) return <FullPageSpinner />;

  const onShift = !!me.shift;
  const ctx: StaffContext = { me, onShift, has: (...d) => d.some((x) => me.user.duties.includes(x)) };
  const tabs = tabsFor(me.user.duties);

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3 md:px-8">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{settings?.name ?? 'Hotel'} · {me.branch.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {me.user.name} · {me.user.jobTitle ?? me.user.duties.map((d) => DUTY_LABELS[d]).join(', ')}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {onShift ? (
              <>
                <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden /> On shift since {formatTime(me.shift!.startedAt)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={shift.isPending}
                  onClick={() => {
                    if (window.confirm('End your shift now?')) shift.mutate('end');
                  }}
                >
                  <Square className="h-3.5 w-3.5" /> End shift
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                className="gap-2"
                disabled={shift.isPending}
                onClick={() => {
                  unlockSound();
                  shift.mutate('start');
                }}
              >
                <Play className="h-3.5 w-3.5" /> Start shift
              </Button>
            )}
            <NotificationBell accountPath="/staff/account" />
            <ThemeToggle />
            <NavLink href="/staff/account" className="rounded-md p-1.5 text-muted-foreground hover:text-foreground" aria-label="Your account">
              <UserCircle className="h-5 w-5" />
            </NavLink>
            <Button variant="ghost" size="icon" onClick={() => void logout()} aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-4 md:px-8" aria-label="Dashboard sections">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              href={t.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )
              }
            >
              <t.icon className="h-4 w-4" aria-hidden />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </header>

      {!onShift && (
        <div className="border-b border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="mx-auto max-w-[1400px] px-4 py-2.5 text-sm md:px-8">
            You’re off shift. You can look around, but start your shift to take orders, seat guests, check guests in or update rooms.
          </p>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1400px] p-4 md:p-8">
        <StaffCtx.Provider value={ctx}>{children}</StaffCtx.Provider>
      </main>
    </div>
  );
}

/** /staff: go to the first screen this person's duties include. */
export function StaffHome() {
  const { user } = useAuth();
  const first = tabsFor(user?.duties ?? [])[0];
  return <Redirect to={first?.to ?? '/staff/me'} />;
}
