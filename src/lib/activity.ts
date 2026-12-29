/** Plain-language labels for activity-log actions. */
const LABELS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.failed': 'Failed sign-in attempt',
  'auth.locked': 'Account locked after failed sign-ins',
  'auth.password_changed': 'Changed their password',
  'user.register': 'Guest signed up',
  'user.create_staff': 'Added a staff member',
  'user.create_manager': 'Added a manager',
  'user.update': 'Updated an account',
  'user.reset_password': 'Reset someone’s password',
  'user.remove': 'Removed someone from the team',
  'user.restore': 'Restored a former team member',
  'team.export': 'Exported the staff list',
  'shift.start': 'Started shift',
  'shift.end': 'Ended shift',
  'shift.end_by_manager': 'Ended someone’s shift',
  'booking.create': 'New booking',
  'booking.confirmed': 'Confirmed a booking',
  'booking.checked_in': 'Checked a guest in',
  'booking.checked_out': 'Checked a guest out',
  'booking.cancelled': 'Cancelled a booking',
  'booking.cancel': 'Guest cancelled a booking',
  'payment.record': 'Took a front-desk payment',
  'payment.refund': 'Marked a payment refunded',
  'payment.test_succeeded': 'Test payment succeeded',
  'payment.test_failed': 'Test payment failed',
  'order.create': 'Order placed by a guest',
  'order.create_at_table': 'Took an order at a lounge table',
  'reservation.create': 'New lounge reservation',
  'reservation.create_by_staff': 'Added a lounge booking',
  'reservation.walk_in': 'Seated a walk-in',
  'reservation.approved': 'Approved a private hire request',
  'reservation.confirmed': 'Confirmed a lounge reservation',
  'reservation.declined': 'Declined a private hire request',
  'reservation.seated': 'Seated a lounge party',
  'reservation.completed': 'Closed a table bill',
  'reservation.no_show': 'Marked a no-show',
  'reservation.cancelled': 'Cancelled a lounge reservation',
  'reservation.cancel': 'Guest cancelled a lounge reservation',
  'lounge.space_create': 'Added a lounge space',
  'lounge.space_update': 'Edited a lounge space',
  'lounge.space_delete': 'Removed a lounge space',
  'order.claim': 'Took an order',
  'order.release': 'Handed an order back',
  'order.assign': 'Assigned an order',
  'order.preparing': 'Started preparing an order',
  'order.ready': 'Order ready for pickup',
  'order.on_the_way': 'Picked up an order',
  'order.delivered': 'Delivered an order',
  'order.cancelled': 'Cancelled an order',
  'order.cancel': 'Guest cancelled an order',
  'email.retry': 'Sent a failed email again',
  'email.test': 'Sent a test email',
  'notifications.preferences': 'Changed their notification settings',
  'housekeeping.clean': 'Cleaned a room',
  'housekeeping.update': 'Updated a room',
  'unit.update': 'Updated a room',
  'unit.create': 'Added a room number',
  'unit.bulk_create': 'Added room numbers',
  'unit.delete': 'Removed a room number',
  'room.create': 'Created a room type',
  'room.update': 'Edited a room type',
  'room.delete': 'Deleted a room type',
  'menu.item_create': 'Added a dish',
  'menu.item_update': 'Edited a dish',
  'menu.item_delete': 'Removed a dish',
  'menu.item_sold_out': 'Marked a dish sold out',
  'menu.item_available': 'Marked a dish available',
  'menu.category_create': 'Added a menu section',
  'menu.category_update': 'Edited a menu section',
  'menu.category_delete': 'Removed a menu section',
  'settings.update': 'Changed brand or payment settings',
  'branch.create': 'Opened a branch',
  'branch.update': 'Edited branch details',
  'upload.image': 'Uploaded an image',
};

export const activityLabel = (action: string) => LABELS[action] ?? action.replace(/[._]/g, ' ');

export const activityTone = (action: string): 'bad' | 'warn' | 'good' | 'neutral' =>
  /failed|locked/.test(action)
    ? 'bad'
    : /cancel|refund|reset_password|end_by_manager|delete|no_show|declined/.test(action)
      ? 'warn'
      : /delivered|checked_in|checked_out|clean|record|seated|walk_in|completed|approved/.test(action)
        ? 'good'
        : 'neutral';

/** Filters offered on the activity page (matched by prefix on the server). */
export const ACTIVITY_GROUPS = [
  { value: '', label: 'Everything' },
  { value: 'shift.', label: 'Shifts' },
  { value: 'booking.', label: 'Bookings' },
  { value: 'payment.', label: 'Payments' },
  { value: 'order.', label: 'Orders' },
  { value: 'reservation.', label: 'Lounge' },
  { value: 'housekeeping.', label: 'Housekeeping' },
  { value: 'auth.', label: 'Sign-ins' },
  { value: 'user.', label: 'Accounts' },
  { value: 'menu.', label: 'Menu' },
] as const;

/** Short summary from the JSON meta, when there is something useful in it. */
export function activityDetail(meta: string | null): string {
  if (!meta) return '';
  try {
    const m = JSON.parse(meta) as Record<string, unknown>;
    const parts: string[] = [];
    for (const key of ['reference', 'number', 'name', 'table', 'amount', 'method', 'from', 'minutes', 'reason']) {
      const v = m[key];
      if (v === undefined || v === null || v === '') continue;
      parts.push(key === 'number' ? `room ${v}` : key === 'from' ? `from ${String(v).toLowerCase().replace('_', ' ')}` : key === 'minutes' ? `${v} min` : String(v));
    }
    return parts.join(' · ');
  } catch {
    return '';
  }
}
