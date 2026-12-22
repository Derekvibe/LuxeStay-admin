'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Copy, KeyRound } from 'lucide-react';
import { ALL_DUTIES, DUTY_HELP, DUTY_LABELS, type Duty, type StaffPerformance } from '@/lib/types';
import { Pill } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { OnDutyDot } from '@/components/StatusBadge';

export const DutyPills = ({ duties }: { duties: Duty[] }) => (
  <div className="flex flex-wrap gap-1">
    {duties.map((d) => (
      <Pill key={d} tone="info">{DUTY_LABELS[d]}</Pill>
    ))}
  </div>
);

/** Checkbox list of duties (a person can have several). */
export function DutyPicker({ value, onChange, idPrefix = 'duty' }: { value: Duty[]; onChange: (d: Duty[]) => void; idPrefix?: string }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">Duties</legend>
      {ALL_DUTIES.map((d) => {
        const id = `${idPrefix}-${d}`;
        const checked = value.includes(d);
        return (
          <label key={d} htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm has-[:checked]:border-primary">
            <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true ? [...value, d] : value.filter((x) => x !== d))} className="mt-0.5" />
            <span>
              <span className="font-medium">{DUTY_LABELS[d]}</span>
              <span className="block text-muted-foreground">{DUTY_HELP[d]}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Shown once after creating an account or resetting a password. */
export function TempPasswordNotice({ name, password }: { name: string; password: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      <p className="flex items-center gap-2 font-medium">
        <KeyRound className="h-4 w-4" aria-hidden /> Temporary password for {name}
      </p>
      <div className="flex items-center gap-2">
        <code className="flex-1 rounded-md bg-background px-3 py-2 font-mono text-base tracking-wide text-foreground">{password}</code>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => {
            void navigator.clipboard.writeText(password).then(() => setCopied(true));
          }}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p>
        Give it to them in person or by a private message. It is shown only this once. They must choose their own password the first time they
        sign in.
      </p>
    </div>
  );
}

export const hours = (minutes: number) => (minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`);

/** Staff performance over a period: one row per person. */
export function PerformanceTable({ rows, showBranch, branchName }: { rows: StaffPerformance[]; showBranch?: boolean; branchName?: (id: string | null) => string }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-5">Person</TableHead>
          {showBranch && <TableHead>Branch</TableHead>}
          <TableHead className="text-right">Time worked</TableHead>
          <TableHead className="text-right">Orders delivered</TableHead>
          <TableHead className="text-right">Avg. delivery</TableHead>
          <TableHead className="text-right">Orders cooked</TableHead>
          <TableHead className="text-right">Check-ins / outs</TableHead>
          <TableHead className="text-right">Payments</TableHead>
          <TableHead className="pr-5 text-right">Rooms cleaned</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((p) => (
          <TableRow key={p.userId}>
            <TableCell className="pl-5">
              <Link href={`/team/${p.userId}`} className="inline-flex items-center gap-2 font-medium hover:underline">
                <OnDutyDot onDuty={p.onDuty} compact />
                {p.name}
              </Link>
              <p className="text-xs text-muted-foreground">{p.jobTitle ?? p.duties.map((d) => DUTY_LABELS[d]).join(' · ')}</p>
            </TableCell>
            {showBranch && <TableCell>{branchName?.(p.branchId)}</TableCell>}
            <TableCell className="text-right tabular-nums">
              {hours(p.minutesWorked)}
              <p className="text-xs text-muted-foreground">{p.shifts} {p.shifts === 1 ? 'shift' : 'shifts'}</p>
            </TableCell>
            <TableCell className="text-right tabular-nums">{p.ordersDelivered || '—'}</TableCell>
            <TableCell className="text-right tabular-nums">{p.avgDeliveryMinutes !== null ? `${p.avgDeliveryMinutes} min` : '—'}</TableCell>
            <TableCell className="text-right tabular-nums">
              {p.ordersPrepared || '—'}
              {p.avgPrepMinutes !== null && <p className="text-xs text-muted-foreground">avg {p.avgPrepMinutes} min</p>}
            </TableCell>
            <TableCell className="text-right tabular-nums">{p.checkIns + p.checkOuts ? `${p.checkIns} / ${p.checkOuts}` : '—'}</TableCell>
            <TableCell className="text-right tabular-nums">{p.paymentsTaken || '—'}</TableCell>
            <TableCell className="pr-5 text-right tabular-nums">{p.roomsCleaned || '—'}</TableCell>
          </TableRow>
        ))}
        {!rows.length && (
          <TableRow>
            <TableCell colSpan={showBranch ? 9 : 8} className="py-12 text-center text-muted-foreground">
              No staff yet.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
