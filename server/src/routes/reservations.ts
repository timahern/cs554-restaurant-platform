import { Router, Response } from "express";
import { Types } from "mongoose";

import Reservation from "../models/Reservation";
import Restaurant from "../models/Restaurant";

import { authenticate, authorize } from "../middleware/auth";
import { AuthRequest } from "../types";

import {
  createReservation,
  modifyReservation,
  cancelReservation,
  updateReservationOutcome,
  reassignTable,
} from "../services/reservationService";

import {
  createReservationValidation,
  modifyReservationValidation,
  cancelReservationValidation,
  reservationIdValidation,
  reservationOutcomeValidation,
  reassignTableValidation,
  myReservationsQueryValidation,
} from "../utils/reservationValidation";

import {
  validateRequest,
  handleReservationError,
  serializeReservation,
  RESTAURANT_FIELDS,
  TABLE_FIELDS,
  GUEST_FIELDS,
} from "./reservationHelpers";

const router = Router();

router.use(authenticate);

// Loads a reservation and works out how the current user relates to it.
const loadWithAccess = async (req: AuthRequest, res: Response) => {
  const reservation = await Reservation.findById(req.params.id);

  if (!reservation) {
    res.status(404).json({ error: "Reservation not found" });
    return null;
  }

  const isGuest = String(reservation.userId) === req.user!.id;

  const isRestaurantOwner =
    req.user!.role === "owner" &&
    Boolean(
      await Restaurant.exists({
        _id: reservation.restaurantId,
        ownerId: req.user!.id,
      })
    );

  if (!isGuest && !isRestaurantOwner) {
    // 404 rather than 403 so reservation ids cannot be probed
    res.status(404).json({ error: "Reservation not found" });
    return null;
  }

  return { reservation, isGuest, isRestaurantOwner };
};

const populated = (id: Types.ObjectId | string) =>
  Reservation.findById(id)
    .populate("restaurantId", RESTAURANT_FIELDS)
    .populate("tableId", TABLE_FIELDS)
    .populate("userId", GUEST_FIELDS);


// POST /api/reservations
// Book a table. The table is assigned automatically.
router.post(
  "/",
  authorize("customer"),
  createReservationValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { restaurantId, date, time, partySize, specialRequests } = req.body;

      const reservation = await createReservation({
        restaurantId,
        userId: req.user!.id,
        date,
        time,
        partySize,
        specialRequests,
      });

      const result = await populated(reservation._id as Types.ObjectId);

      res.status(201).json({
        message: "Reservation confirmed",
        reservation: serializeReservation(result!),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// GET /api/reservations/mine?scope=upcoming|past|all
// The current user's reservations
router.get(
  "/mine",
  myReservationsQueryValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const scope = (req.query.scope as string) || "all";
      const now = new Date();

      const filter: Record<string, unknown> = { userId: req.user!.id };

      if (scope === "upcoming") {
        filter.status = "confirmed";
        filter.endTime = { $gt: now };
      } else if (scope === "past") {
        filter.$or = [
          { status: { $ne: "confirmed" } },
          { endTime: { $lte: now } },
        ];
      }

      const reservations = await Reservation.find(filter)
        .sort({ startTime: scope === "upcoming" ? 1 : -1 })
        .limit(200)
        .populate("restaurantId", RESTAURANT_FIELDS)
        .populate("tableId", TABLE_FIELDS);

      res.json({
        reservations: reservations.map((r) => serializeReservation(r, now)),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// GET /api/reservations/:id
// A single reservation (guest or restaurant owner)
router.get(
  "/:id",
  reservationIdValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const access = await loadWithAccess(req, res);
      if (!access) return;

      const result = await populated(access.reservation._id as Types.ObjectId);

      res.json({ reservation: serializeReservation(result!) });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// PUT /api/reservations/:id
// Guest changes date, time, party size or special requests
router.put(
  "/:id",
  modifyReservationValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const access = await loadWithAccess(req, res);
      if (!access) return;

      if (!access.isGuest) {
        res.status(403).json({ error: "Only the guest can modify this reservation" });
        return;
      }

      const { date, time, partySize, specialRequests } = req.body;

      if (
        date === undefined &&
        time === undefined &&
        partySize === undefined &&
        specialRequests === undefined
      ) {
        res.status(400).json({ error: "No valid fields provided for update" });
        return;
      }

      await modifyReservation(req.params.id, {
        date,
        time,
        partySize,
        specialRequests,
      });

      const result = await populated(req.params.id);

      res.json({
        message: "Reservation updated",
        reservation: serializeReservation(result!),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// PATCH /api/reservations/:id/cancel
// Guest or restaurant owner cancels
router.patch(
  "/:id/cancel",
  cancelReservationValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const access = await loadWithAccess(req, res);
      if (!access) return;

      await cancelReservation(
        req.params.id,
        access.isGuest ? "customer" : "restaurant",
        req.body.reason
      );

      const result = await populated(req.params.id);

      res.json({
        message: "Reservation cancelled",
        reservation: serializeReservation(result!),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// PATCH /api/reservations/:id/status
// Restaurant owner marks completed / no-show (or reverts to confirmed)
router.patch(
  "/:id/status",
  authorize("owner"),
  reservationOutcomeValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const access = await loadWithAccess(req, res);
      if (!access) return;

      if (!access.isRestaurantOwner) {
        res.status(404).json({ error: "Reservation not found" });
        return;
      }

      await updateReservationOutcome(req.params.id, req.body.status);

      const result = await populated(req.params.id);

      res.json({
        message: "Reservation status updated",
        reservation: serializeReservation(result!),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


// PATCH /api/reservations/:id/table
// Restaurant owner moves a reservation to another table
router.patch(
  "/:id/table",
  authorize("owner"),
  reassignTableValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const access = await loadWithAccess(req, res);
      if (!access) return;

      if (!access.isRestaurantOwner) {
        res.status(404).json({ error: "Reservation not found" });
        return;
      }

      await reassignTable(req.params.id, req.body.tableId);

      const result = await populated(req.params.id);

      res.json({
        message: "Table updated",
        reservation: serializeReservation(result!),
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

export default router;
