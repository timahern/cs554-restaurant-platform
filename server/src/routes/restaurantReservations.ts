import { Router, Response } from "express";

import Restaurant from "../models/Restaurant";
import Reservation from "../models/Reservation";

import { authenticate, authorize } from "../middleware/auth";
import { AuthRequest } from "../types";

import { getAvailability } from "../services/reservationService";
import { summarizeDay, summarizeRange, validRange } from "../services/analytics";
import { getRatingSummaries } from "../services/ratings";
import { addDays, getZonedToday } from "../utils/time";

import {
  availabilityQueryValidation,
  restaurantParamValidation,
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

      const summary = summarizeDay(dayReservations);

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

router.get(
  "/analytics",
  authenticate,
  authorize("owner"),
  restaurantParamValidation,
  validateRequest,
  async (req: AuthRequest, res: Response) => {
    try {
      const restaurantId = req.params.restaurantId.toLowerCase();
      const restaurant = await Restaurant.findOne({
        _id: restaurantId,
        ownerId: req.user!.id,
      }).select("timezone");
      if (!restaurant) {
        res.status(404).json({ error: "Restaurant not found" });
        return;
      }

      const { timezone } = restaurant;
      let { from, to } = req.query;
      if (from === undefined && to === undefined) {
        to = getZonedToday(timezone);
        from = addDays(to, -6);
      }
      if (typeof from !== "string" || typeof to !== "string" || !validRange(from, to)) {
        res.status(400).json({ error: "Choose a valid date range of 1 to 90 days." });
        return;
      }

      const [bookings, ratings] = await Promise.all([
        Reservation.find({ restaurantId, date: { $gte: from, $lte: to } })
          .select("date status partySize -_id").lean(),
        getRatingSummaries([restaurantId]),
      ]);
      res.json({
        restaurantId, timezone, from, to,
        ...summarizeRange(from, to, bookings),
        ratingAllTime: ratings.get(restaurantId),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

export default router;
