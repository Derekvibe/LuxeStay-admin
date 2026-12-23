'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Download, Search, UserMinus, UserPlus } from 'lucide-react';
import { api, apiDownload } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDateTime, formatTime } from '@/lib/format';
import type { DirectoryPerson, DirectoryStatus, Duty, StaffDirectory } from '@/lib/types';
import { DUTY_LABELS } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { OnDutyDot, Pill, type Tone } from '@/components/StatusBadge';
import { DutyPills } from '@/components/team/shared';
import { RemovePersonDialog, RestorePersonDialog } from '@/components/team/RemoveRestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const STATUS: Record<DirectoryStatus, [Tone, string]> = {
  ACTIVE: ['good', 'Active'],
  NOT_SET_UP: ['warn', 'Not set up yet'],
  DISABLED: ['bad', 'Disabled'],
  REMOVED: ['neutral', 'Removed'],
};

const Tile = ({ label, value, hint }: { label: string; value: number; hint?: string }) => (
  <div className="rounded-lg border bg-card px-4 py-3">
    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

const matches = (p: DirectoryPerson, q: string) =>
  !q || [p.name, p.email, p.jobTitle ?? '', p.phone ?? ''].some((v) => v.toLowerCase().includes(q));

/**
 * Everyone on the team, grouped by branch, with each branch's manager and
 * headcount. Managers see their own branch; the owner sees every branch
 * (or the one picked in the branch switcher). Exports as CSV.
 */
export function Directory() {
  const { isOwner } = useAuth();
  const { toast } = useToast();
  const [showRemoved, setShowRemoved] = useState(false);
  const [input, setInput] = useState('');
  const [removing, setRemoving] = useState<DirectoryPerson | null>(null);
  const [restoring, setRestoring] = useState<DirectoryPerson | null>(null);
  const q = input.trim().toLowerCase();

  const qs = `includeRemoved=${showRemoved}`;
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-directory', qs],
    queryFn: () => api<StaffDirectory>(`/api/admin/team/directory?${qs}`),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const exportCsv = useMutation({
    mutationFn: () => apiDownload(`/api/admin/team/directory.csv?${qs}`, 'team.csv'),
    onError: (e) => toast({ title: 'Could not export', description: errorMessage(e), variant: 'destructive' }),
  });

  const groups = useMemo(
    () =>
      (data?.branches ?? []).map((g) => ({
        ...g,
        visibleStaff: g.staff.filter((p) => matches(p, q)),
        managerMatch: g.managers.some((p) => matches(p, q)),
      })),
    [data, q],
  );
  const t = data?.totals;
  const multiBranch = (data?.branches.length ?? 0) > 1;

  return (
    <>
      {t && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {multiBranch && <Tile label="Branches" value={t.branches} />}
          <Tile label={t.managers === 1 ? 'Manager' : 'Managers'} value={t.managers} />
          <Tile label="Staff" value={t.staff} hint={t.active !== t.staff ? `${t.active} active` : undefined} />
          <Tile label="On duty now" value={t.onDuty} />
          <Tile label="Not set up yet" value={t.notSetUp} hint="Haven’t signed in" />
          <Tile label="Disabled" value={t.disabled} />
          {showRemoved && <Tile label="Former staff" value={t.removed} />}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-9" placeholder="Search name, email, job or phone" aria-label="Search the team" value={input} onChange={(e) => setInput(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={showRemoved} onCheckedChange={setShowRemoved} aria-label="Show former staff" />
            Show former staff
          </label>
          <Button variant="outline" className="gap-2" disabled={exportCsv.isPending || !data} onClick={() => exportCsv.mutate()}>
            <Download className="h-4 w-4" /> {exportCsv.isPending ? 'Preparing…' : 'Export CSV'}
          </Button>
        </div>
      </div>

      {isLoading && <Skeleton className="h-64" />}
      {error && <p className="text-destructive">{errorMessage(error)}</p>}

      <div className="space-y-6">
        {groups.map((g) => {
          if (q && !g.visibleStaff.length && !g.managerMatch) return null;
          const c = g.counts;
          const duties = (Object.keys(DUTY_LABELS) as Duty[]).filter((d) => c.byDuty[d]);
          return (
            <Card key={g.branch.id} className="overflow-hidden">
              <CardHeader className="gap-3 border-b bg-muted/30 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">
                      {g.branch.name}
                      {g.branch.city && <span className="ml-2 text-sm font-normal text-muted-foreground">{g.branch.city}</span>}
                    </h2>
                    {!g.branch.isActive && <Pill tone="bad">Branch closed</Pill>}
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm">
                    <Pill tone="info">{c.staff} staff</Pill>
                    <Pill tone={c.onDuty ? 'good' : 'neutral'}>{c.onDuty} on duty</Pill>
                    {c.notSetUp > 0 && <Pill tone="warn">{c.notSetUp} not set up</Pill>}
                    {c.disabled > 0 && <Pill tone="bad">{c.disabled} disabled</Pill>}
                    {showRemoved && c.removed > 0 && <Pill tone="neutral">{c.removed} former</Pill>}
                  </div>
                </div>

                <div className="text-sm">
                  <span className="font-medium">{g.managers.length > 1 ? 'Managers: ' : 'Manager: '}</span>
                  {g.managers.length ? (
                    g.managers.map((m, i) => (
                      <span key={m.id}>
                        {i > 0 && ', '}
                        {isOwner ? (
                          <Link href={`/team/${m.id}`} className="hover:underline">{m.name}</Link>
                        ) : (
                          m.name
                        )}
                        <span className="text-muted-foreground"> ({m.email}{m.phone ? ` · ${m.phone}` : ''})</span>
                        {m.status !== 'ACTIVE' && <span className="ml-1"><Pill tone={STATUS[m.status][0]}>{STATUS[m.status][1]}</Pill></span>}
                      </span>
                    ))
                  ) : (
                    <span className="text-amber-700 dark:text-amber-400">No manager assigned{isOwner ? ': add one with “+ Manager”.' : ''}</span>
                  )}
                </div>
                {duties.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {duties.map((d) => `${DUTY_LABELS[d]} ${c.byDuty[d]}`).join(' · ')}
                  </p>
                )}
              </CardHeader>

              <CardContent className="overflow-x-auto p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Name</TableHead>
                      <TableHead>Duties</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Now</TableHead>
                      <TableHead>Last sign-in</TableHead>
                      <TableHead>Account</TableHead>
                      <TableHead className="pr-5 text-right"><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {g.visibleStaff.map((p) => {
                      const removed = p.status === 'REMOVED';
                      return (
                        <TableRow key={p.id} className={removed ? 'opacity-70' : undefined}>
                          <TableCell className="pl-5">
                            <Link href={`/team/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                            <p className="text-xs text-muted-foreground">{p.jobTitle ? `${p.jobTitle} · ` : ''}{p.email}</p>
                          </TableCell>
                          <TableCell><DutyPills duties={p.duties} /></TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{p.phone ?? '—'}</TableCell>
                          <TableCell>
                            {removed ? (
                              <span className="text-sm text-muted-foreground">—</span>
                            ) : (
                              <>
                                <OnDutyDot onDuty={p.onDuty} />
                                {p.onDuty && p.shiftStartedAt && <p className="text-xs text-muted-foreground">since {formatTime(p.shiftStartedAt)}</p>}
                              </>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{p.lastLoginAt ? formatDateTime(p.lastLoginAt) : 'Never'}</TableCell>
                          <TableCell>
                            <Pill tone={STATUS[p.status][0]}>{STATUS[p.status][1]}</Pill>
                            {removed && p.removedAt && (
                              <p className="mt-1 max-w-[16rem] text-xs text-muted-foreground">
                                {formatDate(p.removedAt)}{p.removedReason ? `: ${p.removedReason}` : ''}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="pr-5 text-right">
                            {removed ? (
                              <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => setRestoring(p)}>
                                <UserPlus className="h-4 w-4" /> Restore
                              </Button>
                            ) : (
                              <Button size="sm" variant="ghost" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => setRemoving(p)}>
                                <UserMinus className="h-4 w-4" /> Remove
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {!g.visibleStaff.length && (
                      <TableRow>
                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                          {q ? 'Nobody here matches that search.' : 'No staff at this branch yet.'}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        })}
        {data && !data.branches.length && <p className="text-muted-foreground">No branches yet.</p>}
      </div>

      {removing && <RemovePersonDialog person={removing} onClose={() => setRemoving(null)} />}
      {restoring && <RestorePersonDialog person={restoring} onClose={() => setRestoring(null)} />}
    </>
  );
}
