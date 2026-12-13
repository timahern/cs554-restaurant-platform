
import { Types } from "mongoose";
import Waitlist from "../models/Waitlist";
import Restaurant from "../models/Restaurant";

import {
  createReservation,
  getAvailability,
  ReservationError,
  MIN_LEAD_MINUTES,
} from "./reservationService";

import { reservationEvents } from "./reservationEvents";
import { withRestaurantLock } from "../utils/redisLock";
import { zonedTimeToUtc } from "../utils/time";
import { createWaitlistNotification } from "./notificationService";

export const promoteWaitlist = async (
  restaurantId: string,
  date: string
) => {
  return withRestaurantLock(
    `waitlist:${restaurantId.toLowerCase()}`,
    async () => {
      const restaurant = await Restaurant.findOne({
        _id: restaurantId,
        isActive: true,
      });

      if (!restaurant) {
        return [];
      }

      const entries = await Waitlist.find({
        restaurantId,
        date,
        status: "waiting",
      }).sort({ createdAt: 1, _id: 1 });

      const promoted: string[] = [];

      for (const entry of entries) {
        const startTime = zonedTimeToUtc(
          entry.date,
          entry.time,
          restaurant.timezone
        );

        const earliestStart =
          Date.now() + MIN_LEAD_MINUTES * 60000;

        if (
          !startTime ||
          startTime.getTime() < earliestStart
        ) {
          const expired = await Waitlist.updateOne(
            { _id: entry._id, status: "waiting" },
            { $set: { status: "expired" } }
          );

          if (expired.modifiedCount === 1) {
            await createWaitlistNotification(
              entry,
              "waitlist_expired"
            );
          }

          continue;
        }

        const availability = await getAvailability(
          restaurant,
          entry.date,
          entry.partySize,
          { now: new Date() }
        );

        const slot = availability.slots.find(
          (slot) => slot.time === entry.time
        );

        if (!slot || !slot.available) {
          continue;
        }

        const claimed = await Waitlist.findOneAndUpdate(
          {
            _id: entry._id,
            status: "waiting",
          },
          {
            $set: { status: "processing" },
          },
          {
            new: true,
          }
        );

        if (!claimed) {
          continue;
        }

        let reservation;

        try {
          reservation = await createReservation({
            userId: String(claimed.userId),
            restaurantId: String(claimed.restaurantId),
            date: claimed.date,
            time: claimed.time,
            partySize: claimed.partySize,
          });
        } catch (error) {
          await Waitlist.updateOne(
            {
              _id: claimed._id,
              status: "processing",
            },
            {
              $set: { status: "waiting" },
            }
          );

          if (
            error instanceof ReservationError &&
            [400, 404, 409].includes(error.status)
          ) {
            continue;
          }

          throw error;
        }

        const updated = await Waitlist.updateOne(
          {
            _id: claimed._id,
            status: "processing",
          },
          {
            $set: {
              status: "promoted",
              reservationId: reservation._id as Types.ObjectId,
              promotedAt: new Date(),
            },
          }
        );

        if (updated.modifiedCount === 1) {
          await createWaitlistNotification(
            claimed,
            "waitlist_promoted"
          );

          promoted.push(String(claimed._id));
        }
      }

      return promoted;
    }
  );
};

const processPromotion = (
  restaurantId: string,
  date: string
) => {
  void promoteWaitlist(restaurantId, date).catch((error) => {
    console.error("Waitlist promotion failed:", error);
  });
};

let listenersRegistered = false;

export const registerWaitlistListeners = () => {
  if (listenersRegistered) {
    return;
  }

  listenersRegistered = true;

  reservationEvents.on(
    "reservation:cancelled",
    ({ reservation }) => {
      processPromotion(
        String(reservation.restaurantId),
        reservation.date
      );
    }
  );

  reservationEvents.on(
    "reservation:modified",
    ({ reservation, previous }) => {
      processPromotion(
        String(reservation.restaurantId),
        previous.date
      );
    }
  );

  reservationEvents.on(
    "reservation:statusChanged",
    ({ reservation }) => {
      if (
        reservation.status === "completed" ||
        reservation.status === "no_show"
      ) {
        processPromotion(
          String(reservation.restaurantId),
          reservation.date
        );
      }
    }
  );
};
