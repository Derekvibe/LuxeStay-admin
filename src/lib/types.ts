export type Role = 'GUEST' | 'STAFF' | 'MANAGER' | 'OWNER';
export type Duty = 'RECEPTION' | 'ROOM_SERVICE' | 'KITCHEN' | 'HOUSEKEEPING' | 'HOST';

export const DUTY_LABELS: Record<Duty, string> = {
  RECEPTION: 'Front desk',
  ROOM_SERVICE: 'Room service',
  KITCHEN: 'Kitchen',
  HOUSEKEEPING: 'Housekeeping',
  HOST: 'Lounge host',
};
export const DUTY_HELP: Record<Duty, string> = {
  RECEPTION: 'Arrivals, check-in and check-out, payments at the desk, order alerts',
  ROOM_SERVICE: 'Takes room-service orders to guests ("I\'ll take it")',
  KITCHEN: 'Prepares orders, marks dishes sold out',
  HOUSEKEEPING: 'Sees which rooms need cleaning and marks them clean',
  HOST: 'Lounge reservations and walk-ins, seats parties, takes table payments',
};
export const ALL_DUTIES = Object.keys(DUTY_LABELS) as Duty[];

export interface BranchSummary {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  currency: string;
}

export interface Branch extends BranchSummary {
  /** ISO country code, e.g. "NG". */
  country: string | null;
  countryName: string | null;
  state: string | null;
  /** "Lekki, Lagos, Nigeria" (whatever parts are set). */
  location: string | null;
  description: string | null;
  heroImageUrl: string | null;
  heroImagePath: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  timezone: string;
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: string | null;
  roomServiceEnabled: boolean;
  isActive: boolean;
  sortOrder: number;
  /** Public settings only: the branch has lounge spaces guests can reserve. */
  hasLounge?: boolean;
  staffCount?: number;
  managerCount?: number;
  roomCount?: number;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  branchId: string | null;
  duties: Duty[];
  jobTitle: string | null;
  mustChangePassword: boolean;
  branch?: BranchSummary;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Amenity {
  name: string;
  imageUrl: string | null;
  imagePath: string | null;
}

export interface HotelSettings {
  name: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  logoPath: string | null;
  heroImageUrl: string | null;
  heroImagePath: string | null;
  primaryColor: string;
  accentColor: string;
  email: string | null;
  amenities: Amenity[];
  socialLinks: Record<string, string>;
  payments: {
    payAtHotel: boolean;
    online: boolean;
    onlineEnabledInSettings: boolean;
    provider: string;
    testMode: boolean;
    holdMinutes: number;
  };
  branches?: Branch[];
}

export type UnitStatus = 'AVAILABLE' | 'OUT_OF_SERVICE';
export type Housekeeping = 'CLEAN' | 'DIRTY';

export interface RoomUnit {
  id: string;
  branchId: string;
  number: string;
  floor: string | null;
  roomId: string;
  status: UnitStatus;
  housekeeping: Housekeeping;
  notes: string | null;
  roomName?: string;
}

export interface AdminRoom {
  id: string;
  branchId: string;
  branch?: BranchSummary;
  currency?: string;
  slug: string;
  name: string;
  description: string;
  pricePerNight: number;
  capacity: number;
  bedType: string | null;
  sizeSqm: number | null;
  totalUnits: number;
  imageUrl: string;
  imagePath: string;
  gallery: string[];
  galleryPaths: string[];
  features: string[];
  sortOrder: number;
  isActive: boolean;
  bookingCount: number;
  unitCount: number;
  units: RoomUnit[];
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
export type PaymentState = 'UNPAID' | 'PARTIAL' | 'PAID' | 'REFUND_DUE' | 'REFUNDED' | 'NONE';
export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

export interface Payment {
  id: string;
  reference: string;
  purpose: 'BOOKING' | 'ORDER' | 'RESERVATION';
  bookingId: string | null;
  orderId: string | null;
  reservationId?: string | null;
  amount: number;
  currency: string;
  provider: string;
  method: string;
  status: PaymentStatus;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  note?: string | null;
  providerRef?: string | null;
}

export interface Folio {
  room: number;
  roomService: number;
  charges: number;
  paid: number;
  refunded: number;
  balance: number;
}

export type OrderStatus = 'PENDING_PAYMENT' | 'RECEIVED' | 'PREPARING' | 'READY' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED';

export interface Person {
  id: string;
  name: string;
}

export interface Order {
  id: string;
  reference: string;
  branchId: string;
  currency: string;
  receivedAt: string | null;
  claimedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  claimedBy: Person | null;
  preparedBy: Person | null;
  waitingMinutes: number;
  /** Nobody has taken it and it has waited too long. */
  alert: boolean;
  /** Staff board only: claimed by me. */
  mine?: boolean;
  bookingId: string | null;
  reservationId: string | null;
  /** Room service goes to a ROOM; dine-in goes to a lounge TABLE. */
  destination: 'ROOM' | 'TABLE';
  table?: { reservationReference: string; label: string | null; spaceName: string | null };
  placedBy?: Person | null;
  status: OrderStatus;
  paymentMethod: 'ONLINE' | 'ROOM_CHARGE' | 'TABLE_BILL';
  paymentState?: PaymentState;
  subtotal: number;
  total: number;
  notes: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  roomNumber: string | null;
  items: { id: string; name: string; unitPrice: number; quantity: number; lineTotal: number }[];
  guest?: { id: string | null; name: string; phone?: string | null };
  bookingReference?: string;
  roomType?: string | null;
}

export interface Booking {
  id: string;
  reference: string;
  branchId: string;
  currency: string;
  branch?: BranchSummary & { phone: string | null; address: string | null };
  roomId: string;
  userId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  pricePerNight: number;
  totalPrice: number;
  status: BookingStatus;
  paymentMethod: 'ONLINE' | 'PAY_AT_HOTEL';
  holdExpiresAt: string | null;
  specialRequests: string | null;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  roomNumber: string | null;
  folio?: Folio;
  paymentState?: PaymentState;
  room?: { id: string; name: string; slug: string; imageUrl: string };
  guest?: { id: string; name: string; email: string; phone: string | null };
  payments?: Payment[];
  orders?: Order[];
}

export interface BoardUnit extends RoomUnit {
  roomName: string;
  occupancy: 'OCCUPIED' | 'VACANT' | 'OUT_OF_SERVICE';
  departingToday: boolean;
  booking: Booking | null;
}

export interface BoardSummary {
  total: number;
  occupied: number;
  outOfService: number;
  dirty: number;
  awaitingCheckIn: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  imagePath: string | null;
  tags: string[];
  prepMinutes: number | null;
  isAvailable: boolean;
  sortOrder: number;
}

export interface MenuCategory {
  id: string;
  branchId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  items: MenuItem[];
}

export interface AdminUser extends User {
  isActive: boolean;
  /** Set when they no longer work here (kept for history, can be restored). */
  removedAt: string | null;
  removedReason: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  bookingCount: number;
  onDuty: boolean;
  shiftStartedAt: string | null;
}

export type DirectoryStatus = 'ACTIVE' | 'NOT_SET_UP' | 'DISABLED' | 'REMOVED';

export interface DirectoryPerson {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'STAFF' | 'MANAGER';
  branchId: string | null;
  duties: Duty[];
  jobTitle: string | null;
  status: DirectoryStatus;
  onDuty: boolean;
  shiftStartedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  removedAt: string | null;
  removedReason: string | null;
}

export interface DirectoryCounts {
  staff: number;
  active: number;
  notSetUp: number;
  disabled: number;
  onDuty: number;
  removed: number;
}

export interface StaffDirectory {
  branches: {
    branch: { id: string; name: string; city: string | null; isActive: boolean; slug: string };
    managers: DirectoryPerson[];
    staff: DirectoryPerson[];
    counts: DirectoryCounts & { byDuty: Record<Duty, number> };
  }[];
  totals: DirectoryCounts & { branches: number; managers: number };
}

export interface MonthlyRevenue {
  currency: string;
  collectedThisMonth: number;
  monthly: { month: string; rooms: number; dining: number }[];
}

export interface Stats {
  totals: { rooms: number; sellableRooms: number; guests: number; bookings: number; staff: number };
  today: {
    arrivals: number;
    departures: number;
    inHouse: number;
    occupancyRate: number;
    openOrders: number;
    orderAlerts: number;
    dirtyRooms: number;
    outOfService: number;
    refundsDue: number;
    staffOnDuty: number;
    loungeReservations: number;
    loungeGuests: number;
    loungeRequests: number;
    loungeSeated: number;
  };
  bookingsByStatus: Record<BookingStatus, number>;
  recentBookings: Booking[];
  /** Owner only. */
  money: MonthlyRevenue[] | null;
}

export interface Shift {
  id: string;
  userId: string;
  branchId: string;
  startedAt: string;
  endedAt: string | null;
  minutes: number;
  open: boolean;
  overdue: boolean;
  endNote: string | null;
  user?: Person;
  endedBy?: Person;
  duties?: Duty[];
  jobTitle?: string | null;
}

export interface StaffPerformance {
  userId: string;
  name: string;
  role: Role;
  jobTitle: string | null;
  duties: Duty[];
  branchId: string | null;
  onDuty: boolean;
  shiftStartedAt: string | null;
  minutesWorked: number;
  shifts: number;
  ordersDelivered: number;
  avgDeliveryMinutes: number | null;
  ordersPrepared: number;
  avgPrepMinutes: number | null;
  checkIns: number;
  checkOuts: number;
  paymentsTaken: number;
  roomsCleaned: number;
  partiesSeated: number;
  lastActiveAt: string | null;
}

export interface BranchReport {
  branch: Branch;
  today: string;
  rooms: number;
  inHouse: number;
  occupancyRate: number;
  bookings: number;
  nightsSold: number;
  averageNightlyRate: number;
  collected: { rooms: number; dining: number; lounge: number; total: number };
  lounge: { reservations: number; guests: number; noShows: number };
  refunded: number;
  refundsDue: number;
  ordersDelivered: number;
  staff: number;
  staffOnDuty: number;
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  meta: string | null;
  ip: string | null;
  createdAt: string;
  actor: { id: string; name: string; email: string; role: Role } | null;
  branch: { id: string; name: string } | null;
}

// ---------------------------------------------------------------------------
// Lounge
// ---------------------------------------------------------------------------

export type SpaceKind = 'TABLES' | 'PRIVATE';
export type SpacePricing = 'FREE' | 'DEPOSIT' | 'HIRE_FEE';

export interface LoungeSpace {
  id: string;
  branchId: string;
  branch?: BranchSummary;
  currency?: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  imagePath: string | null;
  kind: SpaceKind;
  capacity: number;
  minPartySize: number;
  maxPartySize: number;
  openingTime: string;
  closingTime: string;
  slotMinutes: number;
  durationMinutes: number;
  pricing: SpacePricing;
  /** Deposit per person, or the hire fee. */
  price: number;
  terms: string | null;
  isActive: boolean;
  sortOrder: number;
}

export type ReservationStatus =
  | 'REQUESTED'
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'SEATED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED'
  | 'DECLINED';

export interface ReservationBill {
  hireFee: number;
  dining: number;
  charges: number;
  paid: number;
  refunded: number;
  /** Still to pay (never negative). */
  balance: number;
  /** Deposit left over after the bill. */
  credit: number;
  /** Deposit / hire fee still due before the table is held. */
  upfrontDue: number;
}

export interface Reservation {
  id: string;
  reference: string;
  branchId?: string;
  spaceId?: string;
  userId?: string | null;
  guestName: string;
  guestPhone?: string | null;
  guestEmail?: string | null;
  date?: string;
  time: string;
  endTime?: string;
  startsAt?: string;
  endsAt?: string;
  partySize: number;
  kind?: SpaceKind;
  pricing?: SpacePricing;
  depositAmount?: number;
  hireFee?: number;
  currency?: string;
  status: ReservationStatus;
  source?: 'ONLINE' | 'STAFF';
  occasion: string | null;
  notes: string | null;
  tableLabel: string | null;
  holdExpiresAt?: string | null;
  approvedAt?: string | null;
  seatedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt?: string;
  space?: { id: string; slug: string; name: string; kind: SpaceKind; terms: string | null };
  branch?: BranchSummary & { phone: string | null; address: string | null };
  bill?: ReservationBill;
  paymentState?: PaymentState;
  payments?: Payment[];
  orders?: Order[];
}

/* ---------- places (branch locations) ---------- */

export interface Country {
  code: string;
  name: string;
  currency: string;
  timezones: string[];
  /** We list its states; otherwise they're typed. */
  hasStates: boolean;
}

/* ---------- notifications and emails ---------- */

export type NotificationCategory = 'bookings' | 'orders' | 'reservations' | 'alerts';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  kind: string;
  title: string;
  body: string;
  /** Console path to open, e.g. "/bookings/abc". */
  link: string | null;
  entity: string | null;
  entityId: string | null;
  branchId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export type NotificationPrefs = Record<NotificationCategory, { email: boolean; inApp: boolean }>;

export type EmailStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

export interface EmailLogEntry {
  id: string;
  to: string;
  subject: string;
  kind: string;
  entity: string | null;
  entityId: string | null;
  branchId: string | null;
  status: EmailStatus;
  attempts: number;
  lastError: string | null;
  sendAfter: string;
  sentAt: string | null;
  createdAt: string;
}

export interface EmailSetup {
  provider: 'none' | 'log' | 'smtp';
  from: string | null;
  host: string | null;
  sending: boolean;
}
