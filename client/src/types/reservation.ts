import type { RatingSummary } from "./review";
import type { Address } from "./restaurant";

export type ReservationStatus =
  | "confirmed"
  | "cancelled"
  | "completed"
  | "no_show";

export interface Reservation {
  _id: string;
  restaurantId: string;
  tableId: string;
  userId: string;
  partySize: number;
  date: string;
  time: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status: ReservationStatus;
  specialRequests: string;
  cancelledAt?: string;
  cancelledBy?: "customer" | "restaurant";
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
  isUpcoming: boolean;
  restaurant?: {
    _id: string;
    name: string;
    address: Address;
    phone: string;
    timezone: string;
    images: string[];
    cuisine: string[];
  };
  table?: {
    _id: string;
    tableNumber: string;
    capacity: number;
  };
  guest?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
}

export type UnavailableReason =
  | "invalid_date"
  | "past_date"
  | "beyond_booking_window"
  | "closed"
  | "party_too_large"
  | "no_tables";

export interface AvailabilitySlot {
  time: string;
  available: boolean;
  availableTables: number;
}

export interface Availability {
  restaurantId: string;
  date: string;
  partySize: number;
  timezone: string;
  durationMinutes: number;
  maxPartySize: number;
  bookingWindowDays: number;
  slots: AvailabilitySlot[];
  reason?: UnavailableReason;
}

export interface CreateReservationInput {
  restaurantId: string;
  date: string;
  time: string;
  partySize: number;
  specialRequests?: string;
}

export interface ModifyReservationInput {
  date?: string;
  time?: string;
  partySize?: number;
  specialRequests?: string;
}

export interface AnalyticsSummary extends DaySummary {
  completedCovers: number;
  cancellationRate: number | null;
  noShowRate: number | null;
}

export interface RestaurantAnalytics {
  restaurantId: string;
  timezone: string;
  from: string;
  to: string;
  summary: AnalyticsSummary;
  daily: (AnalyticsSummary & { date: string })[];
  ratingAllTime: RatingSummary;
}

export interface DaySummary {
  total: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  no_show: number;
  expectedCovers: number;
}

export interface RestaurantDayReservations {
  date: string;
  timezone: string;
  summary: DaySummary;
  reservations: Reservation[];
}
