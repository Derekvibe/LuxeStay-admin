'use client';

import { LogOut, Sparkles, Wrench } from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/format';
import type { BoardSummary, BoardUnit, Housekeeping, UnitStatus } from '@/lib/types';
import { HousekeepingBadge, OccupancyBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export const ROOM_FILTERS = [
  { value: 'all', label: 'All rooms' },
  { value: 'occupied', label: 'Occupied' },
  { value: 'vacant', label: 'Vacant' },
  { value: 'dirty', label: 'Needs cleaning' },
  { value: 'out', label: 'Out of service' },
] as const;

export type RoomChange = { id: string; housekeeping?: Housekeeping; status?: UnitStatus };

/**
 * Live room grid grouped by floor. Used by the manager front desk, reception
 * and housekeeping. `bookingHref` is left out for housekeeping (no guest details).
 */
export function RoomBoard({
  units,
  summary,
  isLoading,
  filter,
  onFilter,
  onChange,
  busy,
  canTakeOutOfService = false,
  bookingHref,
}: {
  units: BoardUnit[] | undefined;
  summary: BoardSummary | undefined;
  isLoading: boolean;
  filter: string;
  onFilter: (f: string) => void;
  onChange?: (change: RoomChange) => void;
  busy: boolean;
  canTakeOutOfService?: boolean;
  bookingHref?: (bookingId: string) => string;
}) {
  const shown = (units ?? []).filter((u) => {
    if (filter === 'occupied') return u.occupancy === 'OCCUPIED';
    if (filter === 'vacant') return u.occupancy === 'VACANT';
    if (filter === 'dirty') return u.housekeeping === 'DIRTY';
    if (filter === 'out') return u.status === 'OUT_OF_SERVICE';
    return true;
  });
  const floors = new Map<string, BoardUnit[]>();
  for (const u of shown) {
    const key = u.floor ?? '—';
    floors.set(key, [...(floors.get(key) ?? []), u]);
  }
  const s = summary;

  return (
    <>
      {s && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              ['Occupied', `${s.occupied} / ${s.total - s.outOfService}`],
              ['Vacant', s.total - s.occupied - s.outOfService],
              ['Needs cleaning', s.dirty],
              ['Out of service', s.outOfService],
            ] as const
          ).map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-2xl font-semibold tabular-nums">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter rooms">
        {ROOM_FILTERS.map((f) => (
          <Button key={f.value} size="sm" variant={filter === f.value ? 'default' : 'outline'} aria-pressed={filter === f.value} onClick={() => onFilter(f.value)}>
            {f.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : !units?.length ? (
        <Card>
          <CardContent className="py-14 text-center text-muted-foreground">No rooms yet. Room numbers are added on the Rooms page.</CardContent>
        </Card>
      ) : !shown.length ? (
        <p className="py-10 text-center text-muted-foreground">No rooms match this filter.</p>
      ) : (
        <div className="space-y-8">
          {[...floors.entries()].map(([floor, list]) => (
            <section key={floor} aria-label={floor === '—' ? 'No floor set' : `Floor ${floor}`}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{floor === '—' ? 'No floor set' : `Floor ${floor}`}</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {list.map((u) => (
                  <li key={u.id}>
                    <Card className={cn('h-full', u.occupancy === 'OCCUPIED' && 'border-sky-300 dark:border-sky-900', u.status === 'OUT_OF_SERVICE' && 'border-dashed')}>
                      <CardContent className="flex h-full flex-col gap-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xl font-semibold tabular-nums">{u.number}</p>
                            <p className="text-xs text-muted-foreground">{u.roomName}</p>
                          </div>
                          <OccupancyBadge value={u.occupancy} />
                        </div>
                        {u.departingToday && (
                          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <LogOut className="h-3 w-3" aria-hidden /> Checking out today
                          </p>
                        )}
                        {u.booking && bookingHref ? (
                          <Link href={bookingHref(u.booking.id)} className="rounded-md bg-muted px-3 py-2 text-sm hover:bg-muted/70">
                            <p className="truncate font-medium">{u.booking.guest?.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Leaves {formatDate(u.booking.checkOut, { year: undefined })}
                              {u.booking.folio && u.booking.folio.balance > 0 ? ' · balance due' : ''}
                            </p>
                          </Link>
                        ) : u.notes ? (
                          <p className="text-xs text-muted-foreground">{u.notes}</p>
                        ) : null}
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                          <HousekeepingBadge value={u.housekeeping} />
                          {onChange && (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant={u.housekeeping === 'DIRTY' ? 'secondary' : 'ghost'}
                                className="h-8 gap-1.5 px-2 text-xs"
                                disabled={busy}
                                onClick={() => onChange({ id: u.id, housekeeping: u.housekeeping === 'CLEAN' ? 'DIRTY' : 'CLEAN' })}
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                {u.housekeeping === 'CLEAN' ? 'Mark dirty' : 'Mark clean'}
                              </Button>
                              {canTakeOutOfService && u.occupancy !== 'OCCUPIED' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 gap-1.5 px-2 text-xs"
                                  disabled={busy}
                                  onClick={() => onChange({ id: u.id, status: u.status === 'AVAILABLE' ? 'OUT_OF_SERVICE' : 'AVAILABLE' })}
                                >
                                  <Wrench className="h-3.5 w-3.5" />
                                  {u.status === 'AVAILABLE' ? 'Take out' : 'Return'}
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
