export type Role = 'GUEST' | 'STAFF' | 'MANAGER' | 'OWNER';
export type Duty = 'RECEPTION' | 'ROOM_SERVICE' | 'KITCHEN' | 'HOUSEKEEPING';

export const DUTY_LABELS: Record<Duty, string> = {
  RECEPTION: 'Front desk',
  ROOM_SERVICE: 'Room service',
  KITCHEN: 'Kitchen',
  HOUSEKEEPING: 'Housekeeping',
};
export const DUTY_HELP: Record<Duty, string> = {
  RECEPTION: 'Arrivals, check-in and check-out, payments at the desk, order alerts',
  ROOM_SERVICE: 'Takes room-service orders to guests ("I\'ll take it")',
  KITCHEN: 'Prepares orders, marks dishes sold out',
  HOUSEKEEPING: 'Sees which rooms need cleaning and marks them clean',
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
  purpose: 'BOOKING' | 'ORDER';
  bookingId: string | null;
  orderId: string | null;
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
  bookingId: string;
  status: OrderStatus;
  paymentMethod: 'ONLINE' | 'ROOM_CHARGE';
  paymentState?: PaymentState;
  subtotal: number;
  total: number;
  notes: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  roomNumber: string | null;
  items: { id: string; name: string; unitPrice: number; quantity: number; lineTotal: number }[];
  guest?: { id: string; name: string; phone?: string | null };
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
  createdAt: string;
  lastLoginAt: string | null;
  bookingCount: number;
  onDuty: boolean;
  shiftStartedAt: string | null;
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
  collected: { rooms: number; dining: number; total: number };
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
