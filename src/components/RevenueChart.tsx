'use client';

import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '@/lib/api';
import type { MonthlyRevenue } from '@/lib/types';
import { useTheme } from '@/contexts/ThemeContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/* Validated categorical slots 1 & 2 (blue, orange), light and dark steps. */
const SERIES = {
  light: { rooms: '#257de0', dining: '#f47230' },
  dark: { rooms: '#338ced', dining: '#e76624' },
};

const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
};

/**
 * Payments collected per month, rooms vs dining (stacked).
 * Branches may use different currencies, so each currency is its own chart.
 */
export function RevenueChart({ revenue, title = 'Payments collected' }: { revenue: MonthlyRevenue[]; title?: string }) {
  const { theme } = useTheme();
  const [showTable, setShowTable] = useState(false);
  const [currency, setCurrency] = useState<string | null>(null);
  const colors = SERIES[theme === 'dark' ? 'dark' : 'light'];
  const current = revenue.find((r) => r.currency === currency) ?? revenue[0];
  const money = (v: number) => formatMoney(v, current?.currency);
  const months = (current?.monthly ?? []).map((m) => ({ ...m, label: monthLabel(m.month), total: m.rooms + m.dining }));

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Last 6 months · this month{' '}
            <span className="font-semibold tabular-nums text-foreground">{current ? money(current.collectedThisMonth) : '—'}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {revenue.length > 1 && (
            <div className="flex rounded-md border p-0.5" role="group" aria-label="Currency">
              {revenue.map((r) => (
                <Button
                  key={r.currency}
                  variant={r.currency === current?.currency ? 'secondary' : 'ghost'}
                  size="sm"
                  className="h-7 px-2.5"
                  aria-pressed={r.currency === current?.currency}
                  onClick={() => setCurrency(r.currency)}
                >
                  {r.currency}
                </Button>
              ))}
            </div>
          )}
          <ul className="flex gap-4 text-xs text-muted-foreground" aria-label="Legend">
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors.rooms }} aria-hidden />Rooms</li>
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors.dining }} aria-hidden />Dining</li>
          </ul>
          <Button variant="ghost" size="sm" onClick={() => setShowTable((s) => !s)} aria-pressed={showTable}>{showTable ? 'Chart' : 'Table'}</Button>
        </div>
      </CardHeader>
      <CardContent>
        {!current ? (
          <p className="py-16 text-center text-sm text-muted-foreground">No payments in the last 6 months.</p>
        ) : showTable ? (
          <Table>
            <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Rooms</TableHead><TableHead className="text-right">Dining</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
            <TableBody>
              {months.map((m) => (
                <TableRow key={m.month}>
                  <TableCell>{m.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(m.rooms)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(m.dining)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{money(m.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="h-64" role="img" aria-label="Stacked bar chart of payments collected per month, split into rooms and dining. Use the Table button for exact values.">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="32%">
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} width={72} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} tickFormatter={(v: number) => money(v).replace(/\.00$/, '')} />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted))', opacity: 0.6 }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as (typeof months)[number];
                    return (
                      <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                        <p className="mb-1 font-medium">{label}</p>
                        <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: colors.rooms }} />Rooms <span className="ml-auto pl-4 tabular-nums">{money(row.rooms)}</span></p>
                        <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: colors.dining }} />Dining <span className="ml-auto pl-4 tabular-nums">{money(row.dining)}</span></p>
                        <p className="mt-1 flex border-t pt-1 font-medium">Total <span className="ml-auto pl-4 tabular-nums">{money(row.total)}</span></p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="rooms" stackId="a" fill={colors.rooms} stroke="hsl(var(--card))" strokeWidth={2} maxBarSize={44} />
                <Bar dataKey="dining" stackId="a" fill={colors.dining} stroke="hsl(var(--card))" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
