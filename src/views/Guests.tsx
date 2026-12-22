'use client';

import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import type { AdminUser, Pagination } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useBranch } from '@/contexts/BranchContext';
import { useToast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/AdminLayout';
import { Pager } from '@/components/Pager';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const Guests = () => {
  const { isOwner } = useAuth();
  const { branch, allBranches } = useBranch();
  const { toast } = useToast();
  const qc = useQueryClient();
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

  const qs = new URLSearchParams({ role: 'GUEST', page: String(page), pageSize: '25', ...(search ? { search } : {}) });
  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', qs.toString()],
    queryFn: () => api<{ users: AdminUser[]; pagination: Pagination }>(`/api/admin/users?${qs}`),
    placeholderData: keepPreviousData,
  });
  const setActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api(`/api/admin/users/${id}`, { method: 'PATCH', ...json({ isActive }) }),
    onSuccess: () => {
      toast({ title: 'Guest account updated' });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => toast({ title: 'Could not update', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <>
      <PageHeader
        title="Guests"
        description={allBranches ? 'Everyone who has signed up on the website or app.' : `Guests who have booked at ${branch?.name ?? 'this branch'}.`}
      />
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input className="pl-9" placeholder="Search name or email" aria-label="Search guests" value={input} onChange={(e) => setInput(e.target.value)} />
      </div>
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Guest</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="text-right">Bookings</TableHead>
              <TableHead>Signed up</TableHead>
              {isOwner && <TableHead className="pr-5">Can sign in</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5}><Skeleton className="h-8" /></TableCell></TableRow>}
            {data?.users.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="pl-5"><p className="font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></TableCell>
                <TableCell className="text-sm">{u.phone ?? '—'}</TableCell>
                <TableCell className="text-right tabular-nums">{u.bookingCount}</TableCell>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(u.createdAt)}</TableCell>
                {isOwner && (
                  <TableCell className="pr-5">
                    <Switch checked={u.isActive} disabled={setActive.isPending} aria-label={`${u.name} can sign in`} onCheckedChange={(v) => { if (v || window.confirm(`Block ${u.name} from signing in?`)) setActive.mutate({ id: u.id, isActive: v }); }} />
                  </TableCell>
                )}
              </TableRow>
            ))}
            {!isLoading && !data?.users.length && (
              <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">{search ? 'No guest matches that search.' : 'No guests yet.'}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <Pager pagination={data?.pagination} onPage={setPage} />
      </Card>
    </>
  );
};

export default Guests;
