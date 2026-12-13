import axios from "axios";
import type { RatingSummary } from "../types/review";
import type { ReservationStatus, UnavailableReason } from "../types/reservation";

export const formatRating = ({ averageRating, reviewCount }: RatingSummary) =>
  averageRating === null
    ? "No reviews yet"
    : `${averageRating.toFixed(1)} / 5 · ${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`;

export const getApiError = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.errors?.[0]?.msg ||
      error.response?.data?.error ||
      fallback
    );
  }
  return fallback;
};

// Today's date (YYYY-MM-DD) in a given time zone
export const todayInZone = (timeZone: string): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return parts; // en-CA formats as YYYY-MM-DD
};

export const addDays = (date: string, days: number): string => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

// "18:30" -> "6:30 PM"
export const formatTime = (time: string): string => {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
};

// "2026-12-07" -> "Mon, Dec 7, 2026" (calendar date, no zone shift)
export const formatDate = (date: string, withYear = true): string => {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(Date.UTC(y, m - 1, d)));
};

export const formatDuration = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
};

// Short zone name such as "EST" for display next to times
export const zoneAbbreviation = (timeZone: string): string => {
  try {
    const part = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "short",
    })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? timeZone;
  } catch {
    return timeZone;
  }
};

export const statusLabels: Record<ReservationStatus, string> = {
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "No-show",
};

export const unavailableMessages: Record<UnavailableReason, string> = {
  invalid_date: "Please choose a valid date.",
  past_date: "That date has already passed.",
  beyond_booking_window: "That date is too far ahead to book.",
  closed: "The restaurant is closed on this day.",
  party_too_large: "No single table can seat a party this large. Please call the restaurant.",
  no_tables: "This restaurant is not taking reservations right now.",
};
