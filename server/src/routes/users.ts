import { Router, Response } from "express";
import { validationResult } from "express-validator";
import User from "../models/User";
import { authenticate } from "../middleware/auth";
import { AuthRequest } from "../types";
import {
  updateProfileValidation,
  changePasswordValidation,
} from "../utils/validation";
import redisClient from "../config/redis";

const router = Router();


router.get(
  "/profile",
  authenticate,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const user = await User.findById(req.user.id);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      res.json({ user: user.toJSON() });
    } catch (error) {
      console.error("Get profile error:", error);
      res.status(500).json({ error: "Server error" });
    }
  }
);



router.put(
  "/profile",
  authenticate,
  updateProfileValidation,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { firstName, lastName, phone } = req.body;

      const user = await User.findById(req.user.id);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      if (firstName !== undefined) user.firstName = firstName;
      if (lastName !== undefined) user.lastName = lastName;
      if (phone !== undefined) user.phone = phone;

      await user.save();

      
      try {
        await redisClient.del(`user:${req.user.id}`);
      } catch (redisErr) {
        console.warn("Redis cache invalidation failed:", redisErr);
      }

      res.json({
        message: "Profile updated successfully",
        user: user.toJSON(),
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ error: "Server error" });
    }
  }
);


router.put(
  "/password",
  authenticate,
  changePasswordValidation,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      if (!req.user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }

      const { currentPassword, newPassword } = req.body;

      const user = await User.findById(req.user.id).select("+password");
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        res.status(401).json({ error: "Current password is incorrect" });
        return;
      }

      user.password = newPassword;
      await user.save();

      
      try {
        await redisClient.del(`user:${req.user.id}`);
      } catch (redisErr) {
        console.warn("Redis cache invalidation failed:", redisErr);
      }

      res.json({ message: "Password updated successfully" });
    } catch (error) {
      console.error("Change password error:", error);
      res.status(500).json({ error: "Server error" });
    }
  }
);



router.get(
  "/:id",
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.params.id).select(
        "firstName lastName role createdAt"
      );
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      res.json({ user: user.toJSON() });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ error: "Server error" });
    }
  }
);

export default router;