'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, KeyRound, Mail, Phone, UserMinus, UserPlus } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateTime, titleCase } from '@/lib/format';
import { activityDetail, activityLabel, activityTone } from '@/lib/activity';
import type { AdminUser, AuditLog, Duty, Role, Shift, StaffPerformance } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useBranch } from '@/contexts/BranchContext';
import { useToast } from '@/hooks/use-toast';
import { OnDutyDot, Pill } from '@/components/StatusBadge';
import { DutyPicker, DutyPills, TempPasswordNotice, hours } from '@/components/team/shared';
import { RemovePersonDialog, RestorePersonDialog } from '@/components/team/RemoveRestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Detail = {
  user: AdminUser;
  shifts: Shift[];
  activity: (Omit<AuditLog, 'actor' | 'branch'> & { branchId: string | null })[];
  performance30d: StaffPerformance | null;
};

function EditDialog({ person, onClose }: { person: AdminUser; onClose: () => void }) {
  const { isOwner } = useAuth();
  const { branches } = useBranch();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(person.name);
  const [phone, setPhone] = useState(person.phone ?? '');
  const [jobTitle, setJobTitle] = useState(person.jobTitle ?? '');
  const [duties, setDuties] = useState<Duty[]>(person.duties);
  const [role, setRole] = useState<Role>(person.role);
  const [branchId, setBranchId] = useState(person.branchId ?? '');

  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {
        name: name.trim(),
        phone: phone.trim() || null,
        jobTitle: jobTitle.trim() || null,
        ...(role === 'STAFF' ? { duties } : {}),
      };
      if (isOwner && role !== person.role) body.role = role;
      if (isOwner && branchId && branchId !== person.branchId) body.branchId = branchId;
      return api(`/api/admin/users/${person.id}`, { method: 'PATCH', ...json(body) });
    },
    onSuccess: () => {
      const moved = role !== person.role || branchId !== person.branchId;
      toast({ title: 'Saved', description: moved ? 'They have been signed out and need to sign in again.' : undefined });
      qc.invalidateQueries({ queryKey: ['admin-user', person.id] });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      onClose();
    },
    onError: (e) => toast({ title: 'Could not save', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit {person.name}</DialogTitle>
          <DialogDescription>Email can’t be changed here. To give someone a new email, add a new account and disable this one.</DialogDescription>
        </DialogHeader>
        <form
          id="edit-person"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (role === 'STAFF' && !duties.length) {
              toast({ title: 'Choose at least one duty', variant: 'destructive' });
              return;
            }
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="e-name">Full name</Label><Input id="e-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required /></div>
            <div className="grid gap-2"><Label htmlFor="e-title">Job title</Label><Input id="e-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={60} /></div>
            <div className="grid gap-2"><Label htmlFor="e-phone">Phone</Label><Input id="e-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></div>
          </div>
          {isOwner && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STAFF">Staff</SelectItem>
                    <SelectItem value="MANAGER">Manager</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Branch</Label>
                <Select value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger><SelectValue placeholder="Choose a branch" /></SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          {role === 'STAFF' && <DutyPicker value={duties} onChange={setDuties} idPrefix="edit" />}
        </form>
        <DialogFooter><Button type="submit" form="edit-person" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

const Person = () => {
  const { id } = useParams();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const { user: me, isOwner } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-user', id],
    queryFn: () => api<Detail>(`/api/admin/users/${id}`),
    refetchInterval: 60_000,
  });

  const setActive = useMutation({
    mutationFn: (isActive: boolean) => api(`/api/admin/users/${id}`, { method: 'PATCH', ...json({ isActive }) }),
    onSuccess: (_d, isActive) => {
      toast({ title: isActive ? 'Account enabled' : 'Account disabled', description: isActive ? undefined : 'They were signed out everywhere and their shift was closed.' });
      qc.invalidateQueries({ queryKey: ['admin-user', id] });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => toast({ title: 'Could not update', description: errorMessage(e), variant: 'destructive' }),
  });
  const reset = useMutation({
    mutationFn: () => api<{ temporaryPassword: string }>(`/api/admin/users/${id}/reset-password`, { method: 'POST', ...json({}) }),
    onSuccess: (r) => {
      setTempPassword(r.temporaryPassword);
      qc.invalidateQueries({ queryKey: ['admin-user', id] });
    },
    onError: (e) => toast({ title: 'Could not reset password', description: errorMessage(e), variant: 'destructive' }),
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-64" /></div>;
  if (error || !data) return <p className="text-destructive">Person not found.</p>;

  const u = data.user;
  const p = data.performance30d;
  const openShift = data.shifts.find((s) => s.open);

  return (
    <>
      <Link href={u.role === 'MANAGER' ? '/team?tab=managers' : '/team'} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Team
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold md:text-3xl">{u.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {u.jobTitle ?? titleCase(u.role)}
            {u.branch ? ` · ${u.branch.name}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {u.role === 'STAFF' && <DutyPills duties={u.duties} />}
            {u.removedAt ? <Pill tone="neutral">Removed {formatDateTime(u.removedAt)}</Pill> : !u.isActive ? <Pill tone="bad">Disabled</Pill> : u.mustChangePassword ? <Pill tone="warn">Hasn’t set a password yet</Pill> : null}
            <OnDutyDot onDuty={!!openShift} />
          </div>
        </div>
        {u.removedAt ? (
          <div className="flex flex-wrap items-center gap-2">
            {u.removedReason && <p className="text-sm text-muted-foreground">Reason: {u.removedReason}</p>}
            <Button className="gap-2" onClick={() => setRestoring(true)}>
              <UserPlus className="h-4 w-4" /> Restore to team
            </Button>
          </div>
        ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
          <Button
            variant="outline"
            className="gap-2"
            disabled={reset.isPending}
            onClick={() => {
              if (window.confirm(`Give ${u.name} a new temporary password? Their current password stops working and they are signed out.`)) reset.mutate();
            }}
          >
            <KeyRound className="h-4 w-4" /> Reset password
          </Button>
          <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
            Can sign in
            <Switch
              checked={u.isActive}
              disabled={setActive.isPending}
              onCheckedChange={(v) => {
                if (v || window.confirm(`Disable ${u.name}? They are signed out at once and can’t sign in until you enable them again.`)) setActive.mutate(v);
              }}
              aria-label="Account enabled"
            />
          </label>
          {(u.role === 'STAFF' || (u.role === 'MANAGER' && isOwner)) && u.id !== me?.id && (
            <Button variant="outline" className="gap-2 text-destructive hover:text-destructive" onClick={() => setRemoving(true)}>
              <UserMinus className="h-4 w-4" /> Remove from team
            </Button>
          )}
        </div>
        )}
      </div>

      {removing && <RemovePersonDialog person={u} onClose={() => setRemoving(false)} />}
      {restoring && <RestorePersonDialog person={u} onClose={() => setRestoring(false)} />}

      {tempPassword && (
        <div className="mb-6">
          <TempPasswordNotice name={u.name.split(' ')[0]} password={tempPassword} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {p && (
            <Card>
              <CardHeader><CardTitle className="text-base font-semibold">Last 30 days</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-3">
                <Stat label="Time on shift" value={hours(p.minutesWorked)} hint={`${p.shifts} shifts`} />
                {(u.duties.includes('ROOM_SERVICE') || p.ordersDelivered > 0) && (
                  <Stat label="Orders delivered" value={p.ordersDelivered} hint={p.avgDeliveryMinutes !== null ? `avg ${p.avgDeliveryMinutes} min from order` : undefined} />
                )}
                {(u.duties.includes('KITCHEN') || p.ordersPrepared > 0) && (
                  <Stat label="Orders cooked" value={p.ordersPrepared} hint={p.avgPrepMinutes !== null ? `avg ${p.avgPrepMinutes} min to ready` : undefined} />
                )}
                {(u.duties.includes('RECEPTION') || p.checkIns + p.checkOuts > 0) && (
                  <>
                    <Stat label="Check-ins / outs" value={`${p.checkIns} / ${p.checkOuts}`} />
                    <Stat label="Payments taken" value={p.paymentsTaken} />
                  </>
                )}
                {(u.duties.includes('HOUSEKEEPING') || p.roomsCleaned > 0) && <Stat label="Rooms cleaned" value={p.roomsCleaned} />}
                {(u.duties.includes('HOST') || p.partiesSeated > 0) && <Stat label="Lounge parties seated" value={p.partiesSeated} />}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Recent activity</CardTitle></CardHeader>
            <CardContent className="p-0">
              {data.activity.length ? (
                <ul className="divide-y">
                  {data.activity.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 text-sm">
                      <div className="min-w-0">
                        <Pill tone={activityTone(a.action)}>{activityLabel(a.action)}</Pill>
                        {activityDetail(a.meta) && <span className="ml-2 text-xs text-muted-foreground">{activityDetail(a.meta)}</span>}
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-6 pb-6 text-sm text-muted-foreground">Nothing recorded yet.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Contact</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <a href={`mailto:${u.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Mail className="h-4 w-4" />{u.email}</a>
              {u.phone && <a href={`tel:${u.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground"><Phone className="h-4 w-4" />{u.phone}</a>}
              <p className="pt-2 text-xs text-muted-foreground">
                Added {formatDateTime(u.createdAt)} · last sign-in {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'never'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base font-semibold">Shifts</CardTitle></CardHeader>
            <CardContent className="p-0">
              {data.shifts.length ? (
                <ul className="divide-y">
                  {data.shifts.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 px-6 py-2.5 text-sm">
                      <div>
                        <p className="tabular-nums">{formatDateTime(s.startedAt)}{s.endedAt ? ` – ${new Date(s.endedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}</p>
                        {s.endNote && <p className="text-xs text-muted-foreground">{s.endNote}{s.endedBy && s.endedBy.id !== u.id ? ` (${s.endedBy.name})` : ''}</p>}
                      </div>
                      <span className="tabular-nums text-muted-foreground">{s.open ? <Pill tone="good">On now · {hours(s.minutes)}</Pill> : hours(s.minutes)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-6 pb-6 text-sm text-muted-foreground">No shifts yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {editing && <EditDialog person={u} onClose={() => setEditing(false)} />}
    </>
  );
};

export default Person;
