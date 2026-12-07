import { Response } from "express";
import { AuthRequest } from "../types";
import {
  withRestaurantLock,
  LockError,
} from "../utils/redisLock";

type AsyncHandler = (
  req: AuthRequest,
  res: Response
) => Promise<void>;

export const lockRestaurant = (
  paramName: string,
  handler: AsyncHandler
): AsyncHandler => {
  return async (req, res): Promise<void> => {
    try {
      await withRestaurantLock(
        req.params[paramName].toLowerCase(),
        async () => {
          await handler(req, res);
        }
      );
    } catch (error) {
      if (error instanceof LockError) {
        res.status(409).json({
          error: error.message,
        });
        return;
      }

      console.error("Restaurant lock error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          error: "Server error",
        });
      }
    }
  };
};