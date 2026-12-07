import { Router, Response } from "express";

import Restaurant from "../models/Restaurant";
import Reservation from "../models/Reservation";

import { authenticate, authorize } from "../middleware/auth";
import { AuthRequest } from "../types";

import { getAvailability } from "../services/reservationService";
import { getZonedToday } from "../utils/time";

import {
  availabilityQueryValidation,
  restaurantReservationsQueryValidation,
} from "../utils/reservationValidation";

import {
  validateRequest,
  handleReservationError,
  serializeReservation,
  getOptionalUser,
  TABLE_FIELDS,
  GUEST_FIELDS,
} from "./reservationHelpers";

// Mounted at /api/restaurants/:restaurantId
const router = Router({ mergeParams: true });


// GET /api/restaurants/:restaurantId/availability?date=YYYY-MM-DD&partySize=N
// Public. Bookable time slots for a date and party size.
//
// When a signed-in guest is modifying a reservation, they can pass
// excludeReservationId so their own booking does not block its own slot.
router.get(
  "/availability",
  availabilityQueryValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurant = await Restaurant.findOne({
        _id: req.params.restaurantId,
        isActive: true,
      });

      if (!restaurant) {
        res.status(404).json({ error: "Restaurant not found" });
        return;
      }

      const date = req.query.date as string;
      const partySize = Number(req.query.partySize);
      const excludeId = req.query.excludeReservationId as string | undefined;

      let excludeReservationId: string | undefined;

      if (excludeId) {
        // Only honour the exclusion for the guest's own reservation;
        // otherwise anyone could see a slot as free that is not.
        const user = getOptionalUser(req);

        if (user) {
          const own = await Reservation.exists({
            _id: excludeId,
            userId: user.id,
            restaurantId: restaurant._id,
          });
          if (own) excludeReservationId = excludeId;
        }
      }

      const availability = await getAvailability(restaurant, date, partySize, {
        excludeReservationId,
      });

      res.json({ availability });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// GET /api/restaurants/:restaurantId/reservations?date=YYYY-MM-DD&status=
// Owner. Reservations for one day (defaults to today in the restaurant's zone).
router.get(
  "/reservations",
  authenticate,
  authorize("owner"),
  restaurantReservationsQueryValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const restaurant = await Restaurant.findOne({
        _id: req.params.restaurantId,
        ownerId: req.user!.id,
      });

      if (!restaurant) {
        res.status(404).json({ error: "Restaurant not found" });
        return;
      }

      const date =
        (req.query.date as string | undefined) ?? getZonedToday(restaurant.timezone);

      const filter: Record<string, unknown> = {
        restaurantId: restaurant._id,
        date,
      };

      if (req.query.status) filter.status = req.query.status;

      const now = new Date();

      const reservations = await Reservation.find(filter)
        .sort({ startTime: 1, createdAt: 1 })
        .populate("tableId", TABLE_FIELDS)
        .populate("userId", GUEST_FIELDS);

      // Summary is computed over the whole day, regardless of status filter
      const dayReservations = req.query.status
        ? await Reservation.find({ restaurantId: restaurant._id, date }).select(
            "status partySize"
          )
        : reservations;

      const summary = {
        total: dayReservations.length,
        confirmed: 0,
        completed: 0,
        cancelled: 0,
        no_show: 0,
        expectedCovers: 0,
      };

      for (const r of dayReservations) {
        summary[r.status] += 1;
        if (r.status === "confirmed" || r.status === "completed") {
          summary.expectedCovers += r.partySize;
        }
      }

      res.json({
        date,
        timezone: restaurant.timezone,
        summary,
        reservations: reservations.map((r) => serializeReservation(r, now)),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

export default router;
