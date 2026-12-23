'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSetSearchParams } from '@/lib/nav';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, formatTime } from '@/lib/format';
import type { AdminUser, Duty, Pagination, Shift, StaffPerformance } from '@/lib/types';
import { DUTY_LABELS } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useBranch } from '@/contexts/BranchContext';
import { useToast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/AdminLayout';
import { OnDutyDot, Pill } from '@/components/StatusBadge';
import { DutyPicker, DutyPills, PerformanceTable, TempPasswordNotice, hours } from '@/components/team/shared';
import { Pager } from '@/components/Pager';
import { Directory } from '@/components/team/Directory';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type NewRole = 'STAFF' | 'MANAGER';

/** Onboard a staff member (managers and owner) or a manager (owner only). */
function NewPersonDialog({ role, onClose }: { role: NewRole; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { branches, branchId } = useBranch();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [duties, setDuties] = useState<Duty[]>([]);
  const [branch, setBranch] = useState<string>(branchId ?? branches[0]?.id ?? '');
  const [created, setCreated] = useState<{ name: string; password: string } | null>(null);
  const isOwnerChoosingBranch = !branchId;

  const create = useMutation({
    mutationFn: () =>
      api<{ user: AdminUser; temporaryPassword: string }>('/api/admin/users', {
        method: 'POST',
        ...json({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          jobTitle: jobTitle.trim() || undefined,
          role,
          duties: role === 'STAFF' ? duties : [],
          ...(isOwnerChoosingBranch || role === 'MANAGER' ? { branchId: branch } : {}),
        }),
      }),
    onSuccess: (r) => {
      setCreated({ name: r.user.name, password: r.temporaryPassword });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-directory'] });
      qc.invalidateQueries({ queryKey: ['admin-performance'] });
    },
    onError: (e) => toast({ title: 'Could not create the account', description: errorMessage(e), variant: 'destructive' }),
  });

  const label = role === 'MANAGER' ? 'manager' : 'staff member';
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>{created.name} has been added</DialogTitle>
              <DialogDescription>
                They sign in at this console with their email and the password below, then choose their own password.
                {role === 'STAFF' ? ' Staff land on their own dashboard, not this one.' : ''}
              </DialogDescription>
            </DialogHeader>
            <TempPasswordNotice name={created.name.split(' ')[0]} password={created.password} />
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add a {label}</DialogTitle>
              <DialogDescription>
                {role === 'MANAGER'
                  ? 'Managers run one branch: bookings, rooms, menu, staff and refunds. They can’t see company money reports or change brand and payment settings.'
                  : 'Choose what they do. Each duty opens the matching screens on their dashboard; they can’t open this console.'}
              </DialogDescription>
            </DialogHeader>
            <form
              id="person-form"
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (role === 'STAFF' && !duties.length) {
                  toast({ title: 'Choose at least one duty', variant: 'destructive' });
                  return;
                }
                create.mutate();
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="p-name">Full name</Label>
                  <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="p-title">
                    Job title <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input id="p-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={60} placeholder={role === 'MANAGER' ? 'General manager' : 'Receptionist, Waiter, Chef…'} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="p-email">Email (used to sign in)</Label>
                  <Input id="p-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="p-phone">
                    Phone <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input id="p-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
                </div>
              </div>
              {(isOwnerChoosingBranch || role === 'MANAGER') && branches.length > 0 && (
                <div className="grid gap-2">
                  <Label>Branch</Label>
                  <Select value={branch} onValueChange={setBranch}>
                    <SelectTrigger><SelectValue placeholder="Choose a branch" /></SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {role === 'STAFF' && <DutyPicker value={duties} onChange={setDuties} idPrefix="new" />}
              <p className="text-xs text-muted-foreground">A temporary password is created for them and shown once on the next screen.</p>
            </form>
            <DialogFooter>
              <Button type="submit" form="person-form" disabled={create.isPending}>
                {create.isPending ? 'Adding…' : `Add ${label}`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Staff or managers: searchable list with duty and on-duty state. */
function PeopleList({ role }: { role: 'STAFF' | 'MANAGER' }) {
  const router = useRouter();
  const navigate = (href: string) => router.push(href);
  const { allBranches } = useBranch();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(input.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [input]);

  const qs = new URLSearchParams({ role, page: String(page), pageSize: '25', ...(search ? { search } : {}) });
  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', qs.toString()],
    queryFn: () => api<{ users: AdminUser[]; pagination: Pagination }>(`/api/admin/users?${qs}`),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  return (
    <>
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input className="pl-9" placeholder="Search name or email" aria-label="Search" value={input} onChange={(e) => setInput(e.target.value)} />
      </div>
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Name</TableHead>
              {role === 'STAFF' && <TableHead>Duties</TableHead>}
              {(allBranches || role === 'MANAGER') && <TableHead>Branch</TableHead>}
              <TableHead>Now</TableHead>
              <TableHead>Last sign-in</TableHead>
              <TableHead className="pr-5">Account</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 5 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}><Skeleton className="h-8" /></TableCell>
                </TableRow>
              ))}
            {data?.users.map((u) => (
              <TableRow key={u.id} className="cursor-pointer" onClick={() => navigate(`/team/${u.id}`)}>
                <TableCell className="pl-5">
                  <Link href={`/team/${u.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                    {u.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">{u.jobTitle ? `${u.jobTitle} · ` : ''}{u.email}</p>
                </TableCell>
                {role === 'STAFF' && <TableCell><DutyPills duties={u.duties} /></TableCell>}
                {(allBranches || role === 'MANAGER') && <TableCell>{u.branch?.name ?? '—'}</TableCell>}
                <TableCell>
                  <OnDutyDot onDuty={u.onDuty} />
                  {u.onDuty && u.shiftStartedAt && <p className="text-xs text-muted-foreground">since {formatTime(u.shiftStartedAt)}</p>}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}</TableCell>
                <TableCell className="pr-5">
                  {!u.isActive ? <Pill tone="bad">Disabled</Pill> : u.mustChangePassword ? <Pill tone="warn">Not set up yet</Pill> : <Pill tone="good">Active</Pill>}
                </TableCell>
              </TableRow>
            ))}
            {!isLoading && !data?.users.length && (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  {search ? 'Nobody matches that search.' : role === 'MANAGER' ? 'No managers yet.' : 'No staff yet. Add your first team member.'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <Pager pagination={data?.pagination} onPage={setPage} />
      </Card>
    </>
  );
}

/** Everyone currently clocked in, with a way to end a forgotten shift. */
function OnDuty() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { allBranches, branches } = useBranch();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-on-duty'],
    queryFn: () => api<{ shifts: Shift[] }>('/api/admin/team/on-duty').then((r) => r.shifts),
    refetchInterval: 30_000,
  });
  const end = useMutation({
    mutationFn: (id: string) => api(`/api/admin/team/shifts/${id}/end`, { method: 'POST', ...json({}) }),
    onSuccess: () => {
      toast({ title: 'Shift ended' });
      qc.invalidateQueries({ queryKey: ['admin-on-duty'] });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      qc.invalidateQueries({ queryKey: ['admin-directory'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (e) => toast({ title: 'Could not end shift', description: errorMessage(e), variant: 'destructive' }),
  });
  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? '';

  return (
    <Card className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Name</TableHead>
            <TableHead>Duties</TableHead>
            {allBranches && <TableHead>Branch</TableHead>}
            <TableHead>Started</TableHead>
            <TableHead className="text-right">On shift for</TableHead>
            <TableHead className="pr-5 text-right"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={6}><Skeleton className="h-8" /></TableCell>
            </TableRow>
          )}
          {data?.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="pl-5">
                <Link href={`/team/${s.userId}`} className="font-medium hover:underline">{s.user?.name}</Link>
                {s.jobTitle && <p className="text-xs text-muted-foreground">{s.jobTitle}</p>}
              </TableCell>
              <TableCell>{s.duties && <DutyPills duties={s.duties} />}</TableCell>
              {allBranches && <TableCell>{branchName(s.branchId)}</TableCell>}
              <TableCell className="whitespace-nowrap text-sm">{formatTime(s.startedAt)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {hours(s.minutes)}
                {s.overdue && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Very long: did they forget to clock out?</p>}
              </TableCell>
              <TableCell className="pr-5 text-right">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={end.isPending}
                  onClick={() => {
                    if (window.confirm(`End ${s.user?.name}’s shift now? Use this when someone forgot to clock out.`)) end.mutate(s.id);
                  }}
                >
                  End shift
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {!isLoading && !data?.length && (
            <TableRow>
              <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                Nobody is on shift right now. Staff clock in from their dashboard or the app.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}

const PERIODS = [
  { value: '1', label: 'Today (24h)' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
];

function Performance() {
  const [days, setDays] = useState('7');
  const { allBranches, branches } = useBranch();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-performance', days],
    queryFn: () => api<{ staff: StaffPerformance[] }>(`/api/admin/team/performance?days=${days}`).then((r) => r.staff),
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Counted from shifts and from what each person did in the system. Delivery time runs from when the order arrived to when it was delivered.</p>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="w-40" aria-label="Period"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Card className="overflow-x-auto">
        {isLoading ? (
          <div className="p-4"><Skeleton className="h-40" /></div>
        ) : (
          <PerformanceTable rows={data ?? []} showBranch={allBranches} branchName={(id) => branches.find((b) => b.id === id)?.name ?? '—'} />
        )}
      </Card>
    </>
  );
}

const TABS = ['staff', 'directory', 'duty', 'performance', 'managers'] as const;

const Team = () => {
  const { isOwner } = useAuth();
  const params = useSearchParams();
  const setParams = useSetSearchParams();
  const tab = TABS.find((t) => t === params.get('tab')) ?? 'staff';
  const [adding, setAdding] = useState<NewRole | null>(null);

  return (
    <>
      <PageHeader
        title="Team"
        description={`Add staff, choose their duties (${Object.values(DUTY_LABELS).join(', ').toLowerCase()}), see who is on shift and how everyone is doing.`}
        actions={
          <div className="flex gap-2">
            {isOwner && (
              <Button variant="outline" className="gap-2" onClick={() => setAdding('MANAGER')}>
                <Plus className="h-4 w-4" /> Manager
              </Button>
            )}
            <Button className="gap-2" onClick={() => setAdding('STAFF')}>
              <Plus className="h-4 w-4" /> Staff member
            </Button>
          </div>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setParams(v === 'staff' ? {} : { tab: v })}>
        <TabsList className="mb-5 flex-wrap">
          <TabsTrigger value="staff">Staff</TabsTrigger>
          <TabsTrigger value="directory">{isOwner ? 'By branch' : 'Directory'}</TabsTrigger>
          <TabsTrigger value="duty">On duty</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          {isOwner && <TabsTrigger value="managers">Managers</TabsTrigger>}
        </TabsList>
        <TabsContent value="staff"><PeopleList role="STAFF" /></TabsContent>
        <TabsContent value="directory"><Directory /></TabsContent>
        <TabsContent value="duty"><OnDuty /></TabsContent>
        <TabsContent value="performance"><Performance /></TabsContent>
        {isOwner && <TabsContent value="managers"><PeopleList role="MANAGER" /></TabsContent>}
      </Tabs>
      {adding && <NewPersonDialog role={adding} onClose={() => setAdding(null)} />}
    </>
  );
};

export default Team;
