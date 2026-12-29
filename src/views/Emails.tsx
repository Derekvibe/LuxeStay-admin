'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailCheck, RotateCw, Send } from 'lucide-react';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import type { EmailLogEntry, EmailSetup, EmailStatus, Pagination } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/AdminLayout';
import { Pill, type Tone } from '@/components/StatusBadge';
import { Pager } from '@/components/Pager';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const STATUS: Record<EmailStatus, [Tone, string]> = {
  PENDING: ['info', 'Queued'],
  SENDING: ['info', 'Sending'],
  SENT: ['good', 'Sent'],
  FAILED: ['bad', 'Failed'],
  SKIPPED: ['neutral', 'Not sent'],
};

const KIND_LABELS: Record<string, string> = {
  'booking.confirmed': 'Booking confirmation',
  'booking.cancelled': 'Booking cancelled',
  'booking.checked_in': 'Welcome (check-in)',
  'booking.checked_out': 'Final bill (check-out)',
  'order.placed': 'Order confirmation',
  'order.cancelled': 'Order cancelled',
  'reservation.confirmed': 'Reservation confirmation',
  'reservation.requested': 'Request received',
  'reservation.approved': 'Request approved, pay to confirm',
  'reservation.declined': 'Request declined',
  'reservation.cancelled': 'Reservation cancelled',
  'payment.receipt': 'Payment receipt',
  'payment.refund_due': 'Late payment, refund due',
  test: 'Test email',
};
const kindLabel = (kind: string) => {
  if (kind.endsWith('.team')) return `Team: ${(KIND_LABELS[kind.slice(0, -5)] ?? kind.slice(0, -5)).replace(/ confirmation$/, '')}`;
  return KIND_LABELS[kind] ?? kind;
};

const SETUP_TEXT: Record<EmailSetup['provider'], string> = {
  smtp: 'Emails are being sent.',
  log: 'Development mode: emails are written to the server log, not sent. Set EMAIL_PROVIDER=smtp and the SMTP settings on the server to send them.',
  none: 'Email is turned off (EMAIL_PROVIDER=none). Nothing is sent.',
};

type LogResponse = { emails: EmailLogEntry[]; failed: number; status: EmailSetup; pagination: Pagination };

/** Every email the system sent (or tried to) for this branch: confirmations to guests and alerts to the team. */
const EmailsPage = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<EmailStatus | ''>('');
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);

  const qs = new URLSearchParams({
    page: String(page),
    pageSize: '30',
    ...(status ? { status } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const { data, isLoading } = useQuery({
    queryKey: ['admin-emails', qs.toString()],
    queryFn: () => api<LogResponse>(`/api/admin/emails?${qs}`),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const preview = useQuery({
    queryKey: ['admin-email', viewing],
    queryFn: () => api<{ email: EmailLogEntry & { html: string; text: string } }>(`/api/admin/emails/${viewing}`),
    enabled: !!viewing,
  });

  const retry = useMutation({
    mutationFn: (id: string) => api(`/api/admin/emails/${id}/retry`, { method: 'POST', ...json({}) }),
    onSuccess: () => {
      toast({ title: 'Sending again' });
      void qc.invalidateQueries({ queryKey: ['admin-emails'] });
    },
    onError: (e) => toast({ title: 'Could not retry', description: errorMessage(e), variant: 'destructive' }),
  });
  const test = useMutation({
    mutationFn: () => api<{ to: string }>('/api/admin/emails/test', { method: 'POST', ...json({}) }),
    onSuccess: (r) => {
      toast({ title: 'Test email queued', description: `Check ${r.to} in a minute.` });
      void qc.invalidateQueries({ queryKey: ['admin-emails'] });
    },
    onError: (e) => toast({ title: 'Could not send a test email', description: errorMessage(e), variant: 'destructive' }),
  });

  const setup = data?.status;

  return (
    <>
      <PageHeader
        title="Email log"
        description="Confirmations sent to guests and alerts sent to your team. Failed emails are retried automatically up to 5 times."
        actions={
          <Button variant="outline" className="gap-2" disabled={test.isPending || setup?.provider === 'none'} onClick={() => test.mutate()}>
            <Send className="h-4 w-4" /> Send me a test email
          </Button>
        }
      />

      {setup && (
        <Alert className="mb-4">
          <MailCheck className="h-4 w-4" />
          <AlertDescription>
            {SETUP_TEXT[setup.provider]}
            {setup.provider === 'smtp' && setup.from ? ` From: ${setup.from}.` : ''}
            {data && data.failed > 0 ? ` ${data.failed} failed: check the error and retry them.` : ''}
          </AlertDescription>
        </Alert>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          className="w-64"
          placeholder="Search by email or subject"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          aria-label="Search emails"
        />
        <Select value={status || 'all'} onValueChange={(v) => { setStatus(v === 'all' ? '' : (v as EmailStatus)); setPage(1); }}>
          <SelectTrigger className="w-40" aria-label="Status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All emails</SelectItem>
            {(Object.keys(STATUS) as EmailStatus[]).map((s) => (
              <SelectItem key={s} value={s}>{STATUS[s][1]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">When</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-5 text-right"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 8 }, (_, i) => (
                <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-6" /></TableCell></TableRow>
              ))}
            {data?.emails.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="whitespace-nowrap pl-5 text-sm tabular-nums">{formatDateTime(e.sentAt ?? e.createdAt)}</TableCell>
                <TableCell className="max-w-[220px] truncate text-sm">{e.to}</TableCell>
                <TableCell className="max-w-md">
                  <button type="button" className="block max-w-full truncate text-left text-sm font-medium hover:underline" onClick={() => setViewing(e.id)}>
                    {e.subject}
                  </button>
                  <p className="text-xs text-muted-foreground">{kindLabel(e.kind)}</p>
                </TableCell>
                <TableCell>
                  <Pill tone={STATUS[e.status][0]}>{STATUS[e.status][1]}</Pill>
                  {e.lastError && e.status !== 'SENT' && (
                    <p className="mt-1 max-w-[260px] truncate text-xs text-red-700 dark:text-red-300" title={e.lastError}>
                      {e.attempts > 1 ? `Try ${e.attempts}: ` : ''}{e.lastError}
                    </p>
                  )}
                </TableCell>
                <TableCell className="pr-5 text-right">
                  {e.status === 'FAILED' && (
                    <Button size="sm" variant="outline" className="gap-1.5" disabled={retry.isPending} onClick={() => retry.mutate(e.id)}>
                      <RotateCw className="h-3.5 w-3.5" /> Retry
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!isLoading && !data?.emails.length && (
              <TableRow><TableCell colSpan={5} className="py-12 text-center text-muted-foreground">No emails yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <Pager pagination={data?.pagination} onPage={setPage} />
      </Card>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="pr-6 text-base">{preview.data?.email.subject ?? 'Email'}</DialogTitle>
          </DialogHeader>
          {preview.data ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">To {preview.data.email.to}</p>
              {/* Shown in a sandboxed frame: no scripts, no access to the console. */}
              <iframe
                title="Email preview"
                sandbox=""
                srcDoc={preview.data.email.html}
                className="h-[60vh] w-full rounded-md border bg-white"
              />
            </div>
          ) : (
            <Skeleton className="h-[60vh]" />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default EmailsPage;
