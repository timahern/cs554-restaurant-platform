
import { Router, Response } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { AuthRequest } from "../types";

import {
  joinWaitlist,
  getMyWaitlist,
  getRestaurantWaitlist,
  cancelWaitlistEntry,
} from "../services/waitlistService";

import {
  joinWaitlistValidation,
  waitlistIdValidation,
  restaurantWaitlistValidation,
} from "../utils/waitlistValidation";

import {
  validateRequest,
  handleReservationError,
} from "./reservationHelpers";

const router = Router();

router.use(authenticate);


router.post(
  "/",
  authorize("customer"),
  joinWaitlistValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { restaurantId, date, time, partySize } = req.body;

      const entry = await joinWaitlist({
        userId: req.user!.id,
        restaurantId,
        date,
        time,
        partySize,
      });

      res.status(201).json({
        message: "Successfully joined the waitlist",
        entry,
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


router.get(
  "/mine",
  authorize("customer"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const entries = await getMyWaitlist(req.user!.id);

      res.json({ entries });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


router.get(
  "/restaurant/:restaurantId",
  authorize("owner"),
  restaurantWaitlistValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const entries = await getRestaurantWaitlist(
        req.params.restaurantId,
        req.user!.id,
        req.query.date as string | undefined,
        req.query.status as string | undefined
      );

      res.json({ entries });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);


router.delete(
  "/:id",
  authorize("customer"),
  waitlistIdValidation,
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const entry = await cancelWaitlistEntry(
        req.params.id,
        req.user!.id
      );

      res.json({
        message: "Waitlist entry cancelled",
        entry,
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

export default router;
