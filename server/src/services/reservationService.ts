import { Types } from "mongoose";

import Restaurant, {
  IRestaurantDocument,
  IBusinessHours,
} from "../models/Restaurant";
import Table, { ITableDocument } from "../models/Table";
import Reservation, {
  IReservationDocument,
  BLOCKING_STATUSES,
} from "../models/Reservation";

import redisClient from "../config/redis";
import { withRestaurantLock } from "../utils/redisLock";
import {
  addDays,
  getDayOfWeek,
  getZonedToday,
  isValidDateString,
  minutesToTime,
  timeToMinutes,
  zonedTimeToUtc,
} from "../utils/time";
import { emitReservationEvent } from "./reservationEvents";

// ---------------------------------------------------------------------------
// Booking rules
// ---------------------------------------------------------------------------

// How far ahead customers can book
export const BOOKING_WINDOW_DAYS = 60;

// Bookings must start at least this many minutes from now
export const MIN_LEAD_MINUTES = 15;

// Availability responses are cached briefly; every write bumps a
// per-restaurant version so stale entries are never read after a change.
const AVAILABILITY_CACHE_TTL_SECONDS = 60;

export class ReservationError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ReservationError";
    this.status = status;
  }
}

const toId = (id: string | Types.ObjectId): string => String(id).toLowerCase();

const minutesFromNow = (minutes: number, now = new Date()): Date =>
  new Date(now.getTime() + minutes * 60 * 1000);

// ---------------------------------------------------------------------------
// Slot generation
// ---------------------------------------------------------------------------

// Start times on the slot grid where a full reservation of `duration`
// minutes fits inside one operating period (it must end by closing time).
export const getSlotTimesForHours = (
  hours: IBusinessHours | undefined,
  duration: number,
  interval: number
): string[] => {
  if (!hours || hours.isClosed) return [];

  const times: string[] = [];

  const periods = [...hours.periods].sort((a, b) =>
    a.open.localeCompare(b.open)
  );

  for (const period of periods) {
    const open = timeToMinutes(period.open);
    const close = timeToMinutes(period.close);

    // Align the first slot to the interval grid
    const first = Math.ceil(open / interval) * interval;

    for (let start = first; start + duration <= close; start += interval) {
      times.push(minutesToTime(start));
    }
  }

  return times;
};

const getHoursForDate = (
  restaurant: IRestaurantDocument,
  date: string
): IBusinessHours | undefined =>
  restaurant.businessHours.find((day) => day.dayOfWeek === getDayOfWeek(date));

export const isSlotWithinHours = (
  restaurant: Pick<IRestaurantDocument, "businessHours">,
  date: string,
  time: string,
  duration: number
): boolean => {
  const hours = restaurant.businessHours.find(
    (day) => day.dayOfWeek === getDayOfWeek(date)
  );

  if (!hours || hours.isClosed) return false;

  const start = timeToMinutes(time);
  const end = start + duration;

  return (hours.periods ?? []).some(
    (period) =>
      start >= timeToMinutes(period.open) && end <= timeToMinutes(period.close)
  );
};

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

export interface AvailabilityResult {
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

const getMaxPartySize = async (restaurantId: Types.ObjectId): Promise<number> => {
  const largest = await Table.findOne({ restaurantId, isActive: true })
    .sort({ capacity: -1 })
    .select("capacity");

  return largest?.capacity ?? 0;
};

// Validates that a date is bookable for this restaurant, ignoring tables.
const checkDateRules = (
  restaurant: IRestaurantDocument,
  date: string,
  now: Date
): UnavailableReason | undefined => {
  if (!isValidDateString(date)) return "invalid_date";

  const today = getZonedToday(restaurant.timezone, now);

  if (date < today) return "past_date";
  if (date > addDays(today, BOOKING_WINDOW_DAYS)) return "beyond_booking_window";

  const hours = getHoursForDate(restaurant, date);
  if (!hours || hours.isClosed || hours.periods.length === 0) return "closed";

  return undefined;
};

// ---------------------------------------------------------------------------
// Availability
// ---------------------------------------------------------------------------

const availabilityVersionKey = (restaurantId: string) =>
  `availability:version:${restaurantId}`;

export const invalidateAvailability = async (
  restaurantId: string | Types.ObjectId
): Promise<void> => {
  try {
    await redisClient.incr(availabilityVersionKey(toId(restaurantId)));
  } catch (error) {
    console.warn("Availability cache invalidation failed:", error);
  }
};

interface AvailabilityOptions {
  excludeReservationId?: string;
  now?: Date;
}

const computeAvailability = async (
  restaurant: IRestaurantDocument,
  date: string,
  partySize: number,
  options: AvailabilityOptions = {}
): Promise<AvailabilityResult> => {
  const now = options.now ?? new Date();
  const restaurantId = restaurant._id as Types.ObjectId;
  const duration = restaurant.reservationDuration;

  const maxPartySize = await getMaxPartySize(restaurantId);

  const result: AvailabilityResult = {
    restaurantId: toId(restaurantId),
    date,
    partySize,
    timezone: restaurant.timezone,
    durationMinutes: duration,
    maxPartySize,
    bookingWindowDays: BOOKING_WINDOW_DAYS,
    slots: [],
  };

  const dateProblem = checkDateRules(restaurant, date, now);
  if (dateProblem) {
    result.reason = dateProblem;
    return result;
  }

  if (maxPartySize === 0) {
    result.reason = "no_tables";
    return result;
  }

  if (partySize > maxPartySize) {
    result.reason = "party_too_large";
    return result;
  }

  const earliestStart = minutesFromNow(MIN_LEAD_MINUTES, now);

  const candidateSlots = getSlotTimesForHours(
    getHoursForDate(restaurant, date),
    duration,
    restaurant.slotInterval || 30
  )
    .map((time) => {
      const start = zonedTimeToUtc(date, time, restaurant.timezone);
      return start
        ? { time, start, end: new Date(start.getTime() + duration * 60000) }
        : null;
    })
    .filter(
      (slot): slot is { time: string; start: Date; end: Date } =>
        slot !== null && slot.start >= earliestStart
    );

  if (candidateSlots.length === 0) {
    return result;
  }

  const tables = await Table.find({
    restaurantId,
    isActive: true,
    capacity: { $gte: partySize },
  }).select("_id");

  const tableIds = tables.map((table) => table._id);

  const dayStart = candidateSlots[0].start;
  const dayEnd = candidateSlots[candidateSlots.length - 1].end;

  const reservationFilter: Record<string, unknown> = {
    tableId: { $in: tableIds },
    status: { $in: BLOCKING_STATUSES },
    startTime: { $lt: dayEnd },
    endTime: { $gt: dayStart },
  };

  if (options.excludeReservationId) {
    reservationFilter._id = { $ne: new Types.ObjectId(options.excludeReservationId) };
  }

  const existing = await Reservation.find(reservationFilter).select(
    "tableId startTime endTime"
  );

  result.slots = candidateSlots.map((slot) => {
    const busy = new Set(
      existing
        .filter((r) => r.startTime < slot.end && r.endTime > slot.start)
        .map((r) => toId(r.tableId))
    );

    const free = tableIds.filter((id) => !busy.has(toId(id))).length;

    return { time: slot.time, available: free > 0, availableTables: free };
  });

  return result;
};

export const getAvailability = async (
  restaurant: IRestaurantDocument,
  date: string,
  partySize: number,
  options: AvailabilityOptions = {}
): Promise<AvailabilityResult> => {
  // Requests that exclude a reservation (modifications) or use a custom
  // clock are never cached.
  if (options.excludeReservationId || options.now) {
    return computeAvailability(restaurant, date, partySize, options);
  }

  const restaurantId = toId(restaurant._id as Types.ObjectId);
  let cacheKey: string | null = null;

  try {
    const version = (await redisClient.get(availabilityVersionKey(restaurantId))) ?? "0";
    // updatedAt is included so restaurant setting changes are picked up too
    const settingsStamp = new Date(restaurant.updatedAt).getTime();
    cacheKey = `availability:${restaurantId}:${version}:${settingsStamp}:${date}:${partySize}`;

    const cached = await redisClient.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as AvailabilityResult;
      // Drop slots that have passed since the entry was cached
      const earliest = minutesFromNow(MIN_LEAD_MINUTES);
      parsed.slots = parsed.slots.filter((slot) => {
        const start = zonedTimeToUtc(date, slot.time, restaurant.timezone);
        return start !== null && start >= earliest;
      });
      return parsed;
    }
  } catch (error) {
    console.warn("Availability cache read failed:", error);
    cacheKey = null;
  }

  const result = await computeAvailability(restaurant, date, partySize, options);

  if (cacheKey) {
    try {
      await redisClient.set(cacheKey, JSON.stringify(result), {
        EX: AVAILABILITY_CACHE_TTL_SECONDS,
      });
    } catch (error) {
      console.warn("Availability cache write failed:", error);
    }
  }

  return result;
};

// ---------------------------------------------------------------------------
// Table assignment
// ---------------------------------------------------------------------------

const getConflictingTableIds = async (
  tableIds: Types.ObjectId[],
  start: Date,
  end: Date,
  excludeReservationId?: Types.ObjectId
): Promise<Set<string>> => {
  const filter: Record<string, unknown> = {
    tableId: { $in: tableIds },
    status: { $in: BLOCKING_STATUSES },
    startTime: { $lt: end },
    endTime: { $gt: start },
  };

  if (excludeReservationId) {
    filter._id = { $ne: excludeReservationId };
  }

  const ids: Types.ObjectId[] = await Reservation.distinct("tableId", filter);
  return new Set(ids.map(toId));
};

// Best-fit assignment: the smallest active table that seats the party and
// is free for the whole window. Keeps large tables free for large parties.
// If `preferredTableId` still fits and is free it is kept (used when a
// reservation is modified, so guests do not get moved unnecessarily).
export const findAvailableTable = async (
  restaurantId: Types.ObjectId,
  partySize: number,
  start: Date,
  end: Date,
  options: { excludeReservationId?: Types.ObjectId; preferredTableId?: Types.ObjectId } = {}
): Promise<ITableDocument | null> => {
  const tables = await Table.find({
    restaurantId,
    isActive: true,
    capacity: { $gte: partySize },
  }).sort({ capacity: 1, tableNumber: 1 });

  if (tables.length === 0) return null;

  const busy = await getConflictingTableIds(
    tables.map((table) => table._id as Types.ObjectId),
    start,
    end,
    options.excludeReservationId
  );

  if (options.preferredTableId) {
    const preferred = tables.find(
      (table) => toId(table._id as Types.ObjectId) === toId(options.preferredTableId!)
    );
    if (preferred && !busy.has(toId(preferred._id as Types.ObjectId))) {
      return preferred;
    }
  }

  return tables.find((table) => !busy.has(toId(table._id as Types.ObjectId))) ?? null;
};

// ---------------------------------------------------------------------------
// Shared validation for create / modify
// ---------------------------------------------------------------------------

interface ResolvedSlot {
  start: Date;
  end: Date;
  duration: number;
}

const resolveBookableSlot = (
  restaurant: IRestaurantDocument,
  date: string,
  time: string,
  now: Date
): ResolvedSlot => {
  const dateProblem = checkDateRules(restaurant, date, now);

  const messages: Record<UnavailableReason, string> = {
    invalid_date: "Invalid reservation date",
    past_date: "Reservations cannot be made in the past",
    beyond_booking_window: `Reservations can be made up to ${BOOKING_WINDOW_DAYS} days in advance`,
    closed: "The restaurant is closed on this date",
    party_too_large: "No table can seat a party of this size",
    no_tables: "This restaurant has no tables available",
  };

  if (dateProblem) {
    throw new ReservationError(400, messages[dateProblem]);
  }

  const duration = restaurant.reservationDuration;
  const interval = restaurant.slotInterval || 30;

  if (timeToMinutes(time) % interval !== 0) {
    throw new ReservationError(
      400,
      `Reservation times must be on a ${interval}-minute interval`
    );
  }

  if (!isSlotWithinHours(restaurant, date, time, duration)) {
    throw new ReservationError(
      400,
      "The selected time is outside the restaurant's reservation hours"
    );
  }

  const start = zonedTimeToUtc(date, time, restaurant.timezone);

  if (!start) {
    throw new ReservationError(400, "The selected time does not exist on this date");
  }

  if (start < minutesFromNow(MIN_LEAD_MINUTES, now)) {
    throw new ReservationError(
      400,
      `Reservations must be made at least ${MIN_LEAD_MINUTES} minutes in advance`
    );
  }

  return { start, end: new Date(start.getTime() + duration * 60000), duration };
};

const assertNoGuestOverlap = async (
  userId: Types.ObjectId,
  start: Date,
  end: Date,
  excludeReservationId?: Types.ObjectId
): Promise<void> => {
  const filter: Record<string, unknown> = {
    userId,
    status: { $in: BLOCKING_STATUSES },
    startTime: { $lt: end },
    endTime: { $gt: start },
  };

  if (excludeReservationId) {
    filter._id = { $ne: excludeReservationId };
  }

  if (await Reservation.exists(filter)) {
    throw new ReservationError(
      409,
      "You already have a reservation that overlaps this time"
    );
  }
};

const loadBookableRestaurant = async (
  restaurantId: string | Types.ObjectId
): Promise<IRestaurantDocument> => {
  const restaurant = await Restaurant.findById(restaurantId);

  if (!restaurant || !restaurant.isActive) {
    throw new ReservationError(404, "Restaurant not found");
  }

  return restaurant;
};

// ---------------------------------------------------------------------------
// Create / modify / cancel
// ---------------------------------------------------------------------------

export interface CreateReservationInput {
  restaurantId: string;
  userId: string;
  date: string;
  time: string;
  partySize: number;
  specialRequests?: string;
}

export const createReservation = async (
  input: CreateReservationInput,
  now = new Date()
): Promise<IReservationDocument> => {
  const restaurantId = toId(input.restaurantId);

  // The restaurant lock is shared with Part 2's table management writes,
  // so a table cannot be deactivated mid-booking, and two bookings for the
  // same restaurant are checked and saved one at a time. This is what
  // prevents double-booking on a standalone MongoDB without transactions.
  const reservation = await withRestaurantLock(restaurantId, async () => {
    // Load inside the lock so settings changes are seen
    const restaurant = await loadBookableRestaurant(restaurantId);
    const slot = resolveBookableSlot(restaurant, input.date, input.time, now);
    const userId = new Types.ObjectId(input.userId);

    await assertNoGuestOverlap(userId, slot.start, slot.end);

    const table = await findAvailableTable(
      restaurant._id as Types.ObjectId,
      input.partySize,
      slot.start,
      slot.end
    );

    if (!table) {
      const maxPartySize = await getMaxPartySize(restaurant._id as Types.ObjectId);
      if (input.partySize > maxPartySize) {
        throw new ReservationError(400, "No table can seat a party of this size");
      }
      throw new ReservationError(
        409,
        "No tables are available at this time. Please choose another time."
      );
    }

    return Reservation.create({
      restaurantId: restaurant._id,
      tableId: table._id,
      userId,
      partySize: input.partySize,
      date: input.date,
      time: input.time,
      startTime: slot.start,
      endTime: slot.end,
      durationMinutes: slot.duration,
      status: "confirmed",
      specialRequests: input.specialRequests ?? "",
    });
  });

  await invalidateAvailability(restaurantId);
  emitReservationEvent("reservation:created", { reservation });

  return reservation;
};

export interface ModifyReservationInput {
  date?: string;
  time?: string;
  partySize?: number;
  specialRequests?: string;
}

const assertModifiable = (reservation: IReservationDocument, now: Date) => {
  if (reservation.status !== "confirmed") {
    throw new ReservationError(409, `A ${reservation.status.replace("_", "-")} reservation cannot be changed`);
  }

  if (reservation.startTime <= now) {
    throw new ReservationError(409, "Reservations cannot be changed after they have started");
  }
};

export const modifyReservation = async (
  reservationId: string,
  changes: ModifyReservationInput,
  now = new Date()
): Promise<IReservationDocument> => {
  const initial = await Reservation.findById(reservationId);
  if (!initial) throw new ReservationError(404, "Reservation not found");

  const restaurantId = toId(initial.restaurantId);

  let previous: { date: string; time: string; partySize: number; tableId: string } | null = null;

  const updated = await withRestaurantLock(restaurantId, async () => {
    // Re-read inside the lock in case it changed meanwhile
    const reservation = await Reservation.findById(reservationId);
    if (!reservation) throw new ReservationError(404, "Reservation not found");

    assertModifiable(reservation, now);

    previous = {
      date: reservation.date,
      time: reservation.time,
      partySize: reservation.partySize,
      tableId: toId(reservation.tableId),
    };

    const date = changes.date ?? reservation.date;
    const time = changes.time ?? reservation.time;
    const partySize = changes.partySize ?? reservation.partySize;

    const slotChanged =
      date !== reservation.date ||
      time !== reservation.time ||
      partySize !== reservation.partySize;

    if (slotChanged) {
      const restaurant = await loadBookableRestaurant(restaurantId);
      const slot = resolveBookableSlot(restaurant, date, time, now);
      const selfId = reservation._id as Types.ObjectId;

      await assertNoGuestOverlap(reservation.userId, slot.start, slot.end, selfId);

      const table = await findAvailableTable(
        restaurant._id as Types.ObjectId,
        partySize,
        slot.start,
        slot.end,
        { excludeReservationId: selfId, preferredTableId: reservation.tableId }
      );

      if (!table) {
        throw new ReservationError(
          409,
          "No tables are available for the requested change. Your original reservation is unchanged."
        );
      }

      reservation.date = date;
      reservation.time = time;
      reservation.partySize = partySize;
      reservation.startTime = slot.start;
      reservation.endTime = slot.end;
      reservation.durationMinutes = slot.duration;
      reservation.tableId = table._id as Types.ObjectId;
    }

    if (changes.specialRequests !== undefined) {
      reservation.specialRequests = changes.specialRequests;
    }

    await reservation.save();
    return reservation;
  });

  await invalidateAvailability(restaurantId);
  if (previous) {
    emitReservationEvent("reservation:modified", { reservation: updated, previous });
  }

  return updated;
};

export const cancelReservation = async (
  reservationId: string,
  cancelledBy: "customer" | "restaurant",
  reason?: string,
  now = new Date()
): Promise<IReservationDocument> => {
  const initial = await Reservation.findById(reservationId);
  if (!initial) throw new ReservationError(404, "Reservation not found");

  const restaurantId = toId(initial.restaurantId);

  const cancelled = await withRestaurantLock(restaurantId, async () => {
    const reservation = await Reservation.findById(reservationId);
    if (!reservation) throw new ReservationError(404, "Reservation not found");

    if (reservation.status !== "confirmed") {
      throw new ReservationError(409, "Only confirmed reservations can be cancelled");
    }

    // Customers cannot cancel once the reservation has started; the
    // restaurant can (e.g. to free a table after a late cancellation call).
    if (cancelledBy === "customer" && reservation.startTime <= now) {
      throw new ReservationError(409, "Reservations cannot be cancelled after they have started");
    }

    reservation.status = "cancelled";
    reservation.cancelledAt = now;
    reservation.cancelledBy = cancelledBy;
    if (reason) reservation.cancellationReason = reason;

    await reservation.save();
    return reservation;
  });

  await invalidateAvailability(restaurantId);
  emitReservationEvent("reservation:cancelled", { reservation: cancelled, cancelledBy });

  return cancelled;
};

// Owner marks a reservation as completed or no-show once it has started.
export const updateReservationOutcome = async (
  reservationId: string,
  status: "completed" | "no_show" | "confirmed",
  now = new Date()
): Promise<IReservationDocument> => {
  const initial = await Reservation.findById(reservationId);
  if (!initial) throw new ReservationError(404, "Reservation not found");

  const restaurantId = toId(initial.restaurantId);

  const updated = await withRestaurantLock(restaurantId, async () => {
    const reservation = await Reservation.findById(reservationId);
    if (!reservation) throw new ReservationError(404, "Reservation not found");

    if (reservation.status === "cancelled") {
      throw new ReservationError(409, "Cancelled reservations cannot be updated");
    }

    if (reservation.startTime > now) {
      throw new ReservationError(
        409,
        "A reservation can only be marked completed or no-show after it starts"
      );
    }

    if (status === "confirmed" && reservation.status !== "confirmed") {
      // Undo a mistaken completed / no-show: the table must still be free
      const busy = await getConflictingTableIds(
        [reservation.tableId],
        reservation.startTime,
        reservation.endTime,
        reservation._id as Types.ObjectId
      );
      if (busy.size > 0) {
        throw new ReservationError(
          409,
          "The table has been booked by another reservation in the meantime"
        );
      }
    }

    reservation.status = status;
    await reservation.save();
    return reservation;
  });

  await invalidateAvailability(restaurantId);
  emitReservationEvent("reservation:statusChanged", { reservation: updated });

  return updated;
};

// Owner moves a reservation to a different table.
export const reassignTable = async (
  reservationId: string,
  tableId: string,
  now = new Date()
): Promise<IReservationDocument> => {
  const initial = await Reservation.findById(reservationId);
  if (!initial) throw new ReservationError(404, "Reservation not found");

  const restaurantId = toId(initial.restaurantId);

  const updated = await withRestaurantLock(restaurantId, async () => {
    const reservation = await Reservation.findById(reservationId);
    if (!reservation) throw new ReservationError(404, "Reservation not found");

    if (reservation.status !== "confirmed") {
      throw new ReservationError(409, "Only confirmed reservations can be moved");
    }

    if (reservation.endTime <= now) {
      throw new ReservationError(409, "Past reservations cannot be moved");
    }

    const table = await Table.findOne({
      _id: tableId,
      restaurantId: reservation.restaurantId,
    });

    if (!table) throw new ReservationError(404, "Table not found");
    if (!table.isActive) throw new ReservationError(409, "Table is inactive");

    if (table.capacity < reservation.partySize) {
      throw new ReservationError(
        409,
        `Table ${table.tableNumber} seats ${table.capacity}, but the party has ${reservation.partySize}`
      );
    }

    const busy = await getConflictingTableIds(
      [table._id as Types.ObjectId],
      reservation.startTime,
      reservation.endTime,
      reservation._id as Types.ObjectId
    );

    if (busy.size > 0) {
      throw new ReservationError(
        409,
        `Table ${table.tableNumber} is already booked at this time`
      );
    }

    reservation.tableId = table._id as Types.ObjectId;
    await reservation.save();
    return reservation;
  });

  await invalidateAvailability(restaurantId);

  return updated;
};

// ---------------------------------------------------------------------------
// Integration helpers for restaurant & table management (Part 2)
// These are called while the caller already holds the restaurant lock.
// ---------------------------------------------------------------------------

const upcomingFilter = (now: Date) => ({
  status: { $in: BLOCKING_STATUSES },
  endTime: { $gt: now },
});

export const countUpcomingReservationsForTable = (
  tableId: string | Types.ObjectId,
  now = new Date()
): Promise<number> =>
  Reservation.countDocuments({ tableId, ...upcomingFilter(now) });

export const countUpcomingReservationsForRestaurant = (
  restaurantId: string | Types.ObjectId,
  now = new Date()
): Promise<number> =>
  Reservation.countDocuments({ restaurantId, ...upcomingFilter(now) });

// Upcoming reservations on a table whose party would no longer fit.
export const countCapacityConflicts = (
  tableId: string | Types.ObjectId,
  newCapacity: number,
  now = new Date()
): Promise<number> =>
  Reservation.countDocuments({
    tableId,
    partySize: { $gt: newCapacity },
    ...upcomingFilter(now),
  });

export const tableHasReservationHistory = async (
  tableId: string | Types.ObjectId
): Promise<boolean> => Boolean(await Reservation.exists({ tableId }));

// Upcoming reservations that would fall outside a proposed schedule.
// Existing reservations keep their stored duration, so a change to the
// default reservation duration only affects new bookings.
export const countReservationsOutsideHours = async (
  restaurantId: string | Types.ObjectId,
  businessHours: IBusinessHours[],
  now = new Date()
): Promise<number> => {
  const upcoming = await Reservation.find({
    restaurantId,
    ...upcomingFilter(now),
  }).select("date time durationMinutes");

  return upcoming.filter(
    (reservation) =>
      !isSlotWithinHours(
        { businessHours },
        reservation.date,
        reservation.time,
        reservation.durationMinutes
      )
  ).length;
};
