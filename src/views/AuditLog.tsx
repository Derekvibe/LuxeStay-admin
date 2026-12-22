'use client';

import { useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatDateTime, titleCase } from '@/lib/format';
import { ACTIVITY_GROUPS, activityDetail, activityLabel, activityTone } from '@/lib/activity';
import type { AuditLog, Pagination } from '@/lib/types';
import { useBranch } from '@/contexts/BranchContext';
import { PageHeader } from '@/components/AdminLayout';
import { Pill } from '@/components/StatusBadge';
import { Pager } from '@/components/Pager';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const ActivityPage = () => {
  const { allBranches } = useBranch();
  const [page, setPage] = useState(1);
  const [group, setGroup] = useState('');
  const qs = new URLSearchParams({ page: String(page), pageSize: '50', ...(group ? { action: group } : {}) });
  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit', qs.toString()],
    queryFn: () => api<{ logs: AuditLog[]; pagination: Pagination }>(`/api/admin/audit-logs?${qs}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Activity"
        description="Everything that happens is recorded: who did it, when and where. Nobody can edit or delete these entries."
        actions={
          <Select value={group || 'all'} onValueChange={(v) => { setGroup(v === 'all' ? '' : v); setPage(1); }}>
            <SelectTrigger className="w-44" aria-label="Show"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ACTIVITY_GROUPS.map((g) => (
                <SelectItem key={g.label} value={g.value || 'all'}>{g.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">When</TableHead>
              <TableHead>Who</TableHead>
              <TableHead>What</TableHead>
              <TableHead>Details</TableHead>
              {allBranches && <TableHead>Branch</TableHead>}
              <TableHead className="pr-5">IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 8 }, (_, i) => (
                <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-6" /></TableCell></TableRow>
              ))}
            {data?.logs.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap pl-5 text-sm tabular-nums">{formatDateTime(l.createdAt)}</TableCell>
                <TableCell className="text-sm">
                  {l.actor ? (
                    <>
                      {l.actor.role === 'STAFF' ? (
                        <Link href={`/team/${l.actor.id}`} className="font-medium hover:underline">{l.actor.name}</Link>
                      ) : (
                        <span className="font-medium">{l.actor.name}</span>
                      )}
                      <p className="text-xs text-muted-foreground">{titleCase(l.actor.role)}</p>
                    </>
                  ) : (
                    <span className="text-muted-foreground">System / visitor</span>
                  )}
                </TableCell>
                <TableCell><Pill tone={activityTone(l.action)}>{activityLabel(l.action)}</Pill></TableCell>
                <TableCell className="max-w-xs truncate text-xs text-muted-foreground" title={l.meta ?? ''}>{activityDetail(l.meta)}</TableCell>
                {allBranches && <TableCell className="text-sm">{l.branch?.name ?? 'Company'}</TableCell>}
                <TableCell className="pr-5 text-xs text-muted-foreground">{l.ip}</TableCell>
              </TableRow>
            ))}
            {!isLoading && !data?.logs.length && (
              <TableRow><TableCell colSpan={6} className="py-12 text-center text-muted-foreground">Nothing recorded yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <Pager pagination={data?.pagination} onPage={setPage} />
      </Card>
    </>
  );
};

export default ActivityPage;
