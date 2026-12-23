'use client';

import { cn } from '@/lib/utils';
import type { BookingStatus, OrderStatus, PaymentState, ReservationStatus } from '@/lib/types';

export type Tone = 'neutral' | 'info' | 'good' | 'warn' | 'bad';

const toneClass: Record<Tone, string> = {
  neutral: 'bg-muted text-muted-foreground border-border',
  info: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-900',
  good: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-900',
  warn: 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900',
  bad: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-900',
};

export const Pill = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
      toneClass[tone],
    )}
  >
    <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
    {children}
  </span>
);

const BOOKING: Record<BookingStatus, [Tone, string]> = {
  PENDING: ['warn', 'Awaiting payment'],
  CONFIRMED: ['info', 'Confirmed'],
  CHECKED_IN: ['good', 'Checked in'],
  CHECKED_OUT: ['neutral', 'Completed'],
  CANCELLED: ['bad', 'Cancelled'],
};

const PAYMENT: Record<PaymentState, [Tone, string]> = {
  UNPAID: ['warn', 'Unpaid'],
  PARTIAL: ['warn', 'Part paid'],
  PAID: ['good', 'Paid'],
  REFUND_DUE: ['info', 'Refund due'],
  REFUNDED: ['neutral', 'Refunded'],
  NONE: ['neutral', 'Nothing to pay'],
};

const ORDER: Record<OrderStatus, [Tone, string]> = {
  PENDING_PAYMENT: ['warn', 'Awaiting payment'],
  RECEIVED: ['info', 'Received'],
  PREPARING: ['info', 'Preparing'],
  READY: ['warn', 'Ready for pickup'],
  ON_THE_WAY: ['info', 'On the way'],
  DELIVERED: ['good', 'Delivered'],
  CANCELLED: ['bad', 'Cancelled'],
};

export const BookingStatusBadge = ({ status }: { status: BookingStatus }) => {
  const [tone, label] = BOOKING[status] ?? ['neutral', status];
  return <Pill tone={tone}>{label}</Pill>;
};

export const PaymentStateBadge = ({ state }: { state: PaymentState }) => {
  const [tone, label] = PAYMENT[state] ?? ['neutral', state];
  return <Pill tone={tone}>{label}</Pill>;
};

export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => {
  const [tone, label] = ORDER[status] ?? ['neutral', status];
  return <Pill tone={tone}>{label}</Pill>;
};

const RESERVATION: Record<ReservationStatus, [Tone, string]> = {
  REQUESTED: ['warn', 'Request'],
  PENDING_PAYMENT: ['warn', 'Awaiting payment'],
  CONFIRMED: ['info', 'Confirmed'],
  SEATED: ['good', 'Seated'],
  COMPLETED: ['neutral', 'Completed'],
  NO_SHOW: ['bad', 'No-show'],
  CANCELLED: ['bad', 'Cancelled'],
  DECLINED: ['neutral', 'Declined'],
};

export const ReservationStatusBadge = ({ status }: { status: ReservationStatus }) => {
  const [tone, label] = RESERVATION[status] ?? ['neutral', status];
  return <Pill tone={tone}>{label}</Pill>;
};

export const HousekeepingBadge = ({ value }: { value: 'CLEAN' | 'DIRTY' }) =>
  value === 'CLEAN' ? <Pill tone="good">Clean</Pill> : <Pill tone="warn">Needs cleaning</Pill>;

export const OccupancyBadge = ({ value }: { value: 'OCCUPIED' | 'VACANT' | 'OUT_OF_SERVICE' }) =>
  value === 'OCCUPIED' ? <Pill tone="info">Occupied</Pill> : value === 'VACANT' ? <Pill tone="neutral">Vacant</Pill> : <Pill tone="bad">Out of service</Pill>;

export const PaymentStatusBadge = ({ status }: { status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED' }) => {
  const map = { PENDING: ['warn', 'Pending'], SUCCEEDED: ['good', 'Succeeded'], FAILED: ['bad', 'Failed'], CANCELLED: ['neutral', 'Cancelled'], REFUNDED: ['neutral', 'Refunded'] } as const;
  const [tone, label] = map[status] ?? ['neutral', status];
  return <Pill tone={tone}>{label}</Pill>;
};

export const OnDutyDot = ({ onDuty, compact = false }: { onDuty: boolean; compact?: boolean }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
    <span
      aria-hidden
      className={cn('h-2 w-2 rounded-full', onDuty ? 'bg-emerald-500 shadow-[0_0_0_3px] shadow-emerald-500/20' : 'bg-muted-foreground/40')}
    />
    <span className={compact ? 'sr-only' : undefined}>{onDuty ? 'On duty' : 'Off duty'}</span>
  </span>
);
