'use client';

import { useState } from 'react';
import { NavLink, Redirect } from '@/lib/nav';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck,
  ClipboardList,
  ConciergeBell,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Palette,
  UserCircle,
  UserRound,
  Users,
  UtensilsCrossed,
  Wine,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useBranch } from '@/contexts/BranchContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationBell } from '@/components/NotificationBell';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; end?: boolean; ownerOnly?: boolean; managerOnly?: boolean };

const groups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Operations',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/front-desk', label: 'Front desk', icon: ConciergeBell },
      { to: '/bookings', label: 'Bookings', icon: CalendarCheck },
      { to: '/orders', label: 'Orders', icon: ClipboardList },
      { to: '/lounge', label: 'Lounge', icon: Wine },
    ],
  },
  {
    label: 'Branch',
    items: [
      { to: '/team', label: 'Team', icon: Users },
      { to: '/rooms', label: 'Rooms', icon: BedDouble },
      { to: '/menu', label: 'Menu', icon: UtensilsCrossed },
      { to: '/lounge-spaces', label: 'Lounge spaces', icon: Wine },
      { to: '/guests', label: 'Guests', icon: UserRound },
      { to: '/branches', label: 'Branch details', icon: Building2, managerOnly: true },
      { to: '/activity', label: 'Activity log', icon: Activity },
      { to: '/emails', label: 'Email log', icon: Mail },
    ],
  },
  {
    label: 'Company',
    items: [
      { to: '/reports', label: 'Reports', icon: BarChart3, ownerOnly: true },
      { to: '/branches', label: 'Branches', icon: Building2, ownerOnly: true },
      { to: '/settings', label: 'Brand & payments', icon: Palette, ownerOnly: true },
    ],
  },
];

const WEBSITE_URL = process.env.NEXT_PUBLIC_WEBSITE_URL || 'http://localhost:8080';

export const FullPageSpinner = () => (
  <div className="grid min-h-screen place-items-center" role="status" aria-label="Loading">
    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
  </div>
);

/** Owner's branch picker. Managers just see their branch name. */
function BranchSwitcher() {
  const { isOwner } = useAuth();
  const { branches, branchId, branch, setBranchId } = useBranch();
  if (!isOwner) {
    return branch ? (
      <p className="flex items-center gap-2 text-sm font-medium">
        <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden /> {branch.name}
      </p>
    ) : null;
  }
  if (branches.length <= 1) {
    return branch ? <p className="text-sm font-medium">{branch.name}</p> : null;
  }
  return (
    <Select value={branchId ?? 'all'} onValueChange={(v) => setBranchId(v === 'all' ? null : v)}>
      <SelectTrigger className="h-9 w-[220px]" aria-label="Branch">
        <Building2 className="mr-2 h-4 w-4 text-muted-foreground" aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All branches</SelectItem>
        {branches.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.name}
            {!b.isActive ? ' (closed)' : ''}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** The management console: managers (their branch) and the owner (all branches). */
export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isOwner, isManager, isLoading, logout } = useAuth();
  const { settings } = useSettings();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (isLoading) return <FullPageSpinner />;
  if (!user) return <Redirect to={`/login?from=${encodeURIComponent(pathname ?? '/')}`} />;
  if (user.mustChangePassword) return <Redirect to="/change-password" />;
  // Staff never get the management console.
  if (user.role === 'STAFF') return <Redirect to="/staff" />;
  if (!isOwner && !isManager) return <Redirect to="/login" />;

  const name = settings?.name ?? 'Hotel';

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-background transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Console navigation"
      >
        <div className="flex h-16 items-center gap-2.5 border-b px-5">
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} alt="" className="h-8 w-8 rounded-md object-contain" />
          ) : (
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary font-display font-semibold text-primary-foreground">
              {name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">{name}</p>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{isOwner ? 'Owner' : 'Manager'} console</p>
          </div>
          <Button variant="ghost" size="icon" className="ml-auto md:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto p-3">
          {groups.map((g) => {
            const items = g.items.filter((i) => (!i.ownerOnly || isOwner) && (!i.managerOnly || isManager));
            if (!items.length) return null;
            return (
              <div key={g.label}>
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>
                <ul className="space-y-0.5">
                  {items.map((item) => (
                    <li key={item.to + item.label}>
                      <NavLink
                        href={item.to}
                        end={item.end}
                        onClick={() => setOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                            isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                          )
                        }
                      >
                        <item.icon className="h-4 w-4" aria-hidden />
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="space-y-3 border-t p-4">
          <a href={WEBSITE_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
            <ExternalLink className="h-3.5 w-3.5" /> View guest website
          </a>
          <NavLink href="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-md text-sm hover:text-primary">
            <UserCircle className="h-8 w-8 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0">
              <span className="block truncate font-medium">{user.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          </NavLink>
          <Button variant="outline" size="sm" className="w-full gap-2" onClick={() => void logout()}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:px-8">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <BranchSwitcher />
          <p className="ml-auto hidden text-sm text-muted-foreground lg:block">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <NotificationBell accountPath="/account" />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Owner-only pages (the API refuses these for managers too). */
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  const { isOwner } = useAuth();
  if (!isOwner) return <Redirect to="/" />;
  return <>{children}</>;
}

/**
 * Screens about one location (room board, menu). When the owner is looking
 * at all branches, ask them to pick one first.
 */
export function NeedsBranch({ children, what }: { children: React.ReactNode; what: string }) {
  const { allBranches, branches, setBranchId } = useBranch();
  if (!allBranches) return <>{children}</>;
  return (
    <Card>
      <CardContent className="space-y-4 py-10 text-center">
        <Building2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
        <div>
          <p className="font-medium">Choose a branch to see its {what}</p>
          <p className="text-sm text-muted-foreground">Each location has its own.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {branches.map((b) => (
            <Button key={b.id} variant="outline" onClick={() => setBranchId(b.id)}>
              {b.name}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
