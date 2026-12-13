import type { IReservationDocument } from "../models/Reservation";
import { addDays, isValidDateString } from "../utils/time";

type Booking = Pick<IReservationDocument, "date" | "status" | "partySize">;

export function validRange(from: string, to: string) {
  return isValidDateString(from) && isValidDateString(to) &&
    from <= to && to <= addDays(from, 89);
}

function emptyCounts() {
  return {
    total: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    no_show: 0,
    expectedCovers: 0,
    completedCovers: 0,
  };
}

type Counts = ReturnType<typeof emptyCounts>;

function count(summary: Counts, { status, partySize }: Booking) {
  summary.total++;
  summary[status]++;
  if (status === "confirmed" || status === "completed") summary.expectedCovers += partySize;
  if (status === "completed") summary.completedCovers += partySize;
}

export function summarizeDay(bookings: Booking[]) {
  const counts = emptyCounts();
  for (const booking of bookings) count(counts, booking);
  const { completedCovers, ...summary } = counts;
  return summary;
}

function withRates(counts: Counts) {
  const outcomes = counts.completed + counts.no_show;
  return {
    ...counts,
    cancellationRate: counts.total ? counts.cancelled / counts.total : null,
    noShowRate: outcomes ? counts.no_show / outcomes : null,
  };
}

export function summarizeRange(from: string, to: string, bookings: Booking[]) {
  const total = emptyCounts();
  const days = new Map<string, Counts>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    days.set(date, emptyCounts());
  }
  for (const booking of bookings) {
    count(days.get(booking.date)!, booking);
    count(total, booking);
  }
  const daily = Array.from(days, ([date, counts]) => ({ date, ...withRates(counts) }));
  return { summary: withRates(total), daily };
}
