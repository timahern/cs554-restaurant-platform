
import { Router, Response } from "express";
import { param } from "express-validator";
import { authenticate } from "../middleware/auth";
import { AuthRequest } from "../types";

import {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../services/notificationService";

import {
  validateRequest,
  handleReservationError,
} from "./reservationHelpers";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const result = await getNotifications(req.user!.id);

      res.json(result);
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

router.get(
  "/unread-count",
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const unreadCount = await getUnreadCount(req.user!.id);

      res.json({ unreadCount });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

router.patch(
  "/read-all",
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const modifiedCount = await markAllNotificationsAsRead(
        req.user!.id
      );

      res.json({
        message: "All notifications marked as read",
        modifiedCount,
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

router.patch(
  "/:id/read",
  [
    param("id")
      .isMongoId()
      .withMessage("Invalid notification ID"),
  ],
  validateRequest,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const notification = await markNotificationAsRead(
        req.params.id,
        req.user!.id
      );

      res.json({
        message: "Notification marked as read",
        notification,
      });
    } catch (error) {
      handleReservationError(error, res);
    }
  }
);

export default router;
