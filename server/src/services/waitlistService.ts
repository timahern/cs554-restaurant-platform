import Waitlist from "../models/Waitlist";
import Restaurant from "../models/Restaurant";
import Reservation from "../models/Reservation";

import { getAvailability, ReservationError } from "./reservationService";

import { withRestaurantLock } from "../utils/redisLock";
import { zonedTimeToUtc } from "../utils/time";
import { createWaitlistNotification } from "./notificationService";

export interface JoinWaitlistInput {
  userId: string;
  restaurantId: string;
  date: string;
  time: string;
  partySize: number;
}

export const joinWaitlist = async (input: JoinWaitlistInput) => {
  const { userId, restaurantId, date, time, partySize } = input;

  return withRestaurantLock(restaurantId.toLowerCase(), async () => {
    const restaurant = await Restaurant.findOne({
      _id: restaurantId,
      isActive: true,
    });

    if (!restaurant) {
      throw new ReservationError(404, "Restaurant not found");
    }

    const existing = await Waitlist.findOne({
      userId,
      restaurantId,
      date,
      time,
      status: { $in: ["waiting", "processing"] },
    });

    if (existing) {
      throw new ReservationError(
        409,
        "You are already on the waitlist for this time",
      );
    }

    const availability = await getAvailability(restaurant, date, partySize, {
      now: new Date(),
    });

    if (availability.reason) {
      throw new ReservationError(
        400,
        `This date or party size is not bookable: ${availability.reason}`,
      );
    }

    const slot = availability.slots.find((slot) => slot.time === time);

    if (!slot) {
      throw new ReservationError(
        400,
        "The selected time is not a valid reservation slot",
      );
    }

    if (slot.available) {
      throw new ReservationError(
        409,
        "A table is available. Please make a reservation instead",
      );
    }

    const startTime = zonedTimeToUtc(date, time, restaurant.timezone);

    if (!startTime) {
      throw new ReservationError(400, "Invalid reservation time");
    }

    const endTime = new Date(
      startTime.getTime() + restaurant.reservationDuration * 60000,
    );

    const existingReservation = await Reservation.exists({
      userId,
      status: "confirmed",
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    });

    if (existingReservation) {
      throw new ReservationError(
        409,
        "You already have an overlapping reservation",
      );
    }

    try {
      const entry = await Waitlist.create({
        userId,
        restaurantId,
        date,
        time,
        partySize,
        status: "waiting",
      });

      await createWaitlistNotification(entry, "waitlist_joined");

      return entry;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ReservationError(
          409,
          "You are already on the waitlist for this time",
        );
      }

      throw error;
    }
  });
};

export const getMyWaitlist = async (userId: string) => {
  return Waitlist.find({ userId })
    .populate("restaurantId", "name address timezone images")
    .sort({ createdAt: -1 })
    .limit(200);
};

export const getRestaurantWaitlist = async (
  restaurantId: string,
  ownerId: string,
  date?: string,
  status?: string,
) => {
  const restaurant = await Restaurant.findOne({
    _id: restaurantId,
    ownerId,
  });

  if (!restaurant) {
    throw new ReservationError(404, "Restaurant not found");
  }

  const filter: Record<string, unknown> = { restaurantId };

  if (date) {
    filter.date = date;
  }

  if (status) {
    filter.status = status;
  }

  return Waitlist.find(filter)
    .populate("userId", "firstName lastName email phone")
    .sort({ createdAt: 1, _id: 1 })
    .limit(200);
};

export const cancelWaitlistEntry = async (
  waitlistId: string,
  userId: string,
) => {
  const entry = await Waitlist.findOneAndUpdate(
    {
      _id: waitlistId,
      userId,
      status: "waiting",
    },
    {
      $set: { status: "cancelled" },
    },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!entry) {
    const existing = await Waitlist.exists({
      _id: waitlistId,
      userId,
    });

    if (!existing) {
      throw new ReservationError(404, "Waitlist entry not found");
    }

    throw new ReservationError(
      409,
      "This waitlist entry can no longer be cancelled",
    );
  }

  await createWaitlistNotification(entry, "waitlist_cancelled");

  return entry;
};
