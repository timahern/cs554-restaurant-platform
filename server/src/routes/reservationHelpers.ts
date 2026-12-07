import { Response, NextFunction } from "express";
import mongoose, { Types } from "mongoose";
import { validationResult } from "express-validator";

import jwt from "jsonwebtoken";

import { AuthRequest, JwtPayload } from "../types";
import { LockError } from "../utils/redisLock";
import { ReservationError } from "../services/reservationService";

const JWT_SECRET = process.env.JWT_SECRET || "cs554-restaurant-platform-dev-secret";

// Reads the signed-in user on a public route, if there is one.
// Mirrors the token lookup in middleware/auth.ts but never rejects.
export const getOptionalUser = (req: AuthRequest): JwtPayload | null => {
  const header = req.headers.authorization;
  const token =
    header && header.startsWith("Bearer ")
      ? header.split(" ")[1]
      : req.cookies?.token;

  if (!token) return null;

  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
};

export const validateRequest = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }

  next();
};

export const handleReservationError = (error: unknown, res: Response): void => {
  if (res.headersSent) return;

  if (error instanceof ReservationError) {
    res.status(error.status).json({ error: error.message });
    return;
  }

  if (error instanceof LockError) {
    res.status(409).json({
      error: "This restaurant is busy processing another booking. Please try again.",
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      errors: Object.values(error.errors).map((err) => ({
        msg: err.message,
        path: err.path,
      })),
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: "Invalid data format" });
    return;
  }

  console.error("Reservation API error:", error);
  res.status(500).json({ error: "Server error" });
};

type Populated = Record<string, any> | Types.ObjectId | undefined | null;

const isPopulated = (value: Populated): value is Record<string, any> =>
  Boolean(value) && !(value instanceof Types.ObjectId) && "_id" in (value as object);

// Builds a consistent JSON shape whether or not related documents were
// populated. Populated restaurant / table / user documents are exposed as
// `restaurant`, `table` and `guest`, and the id fields stay plain ids.
export const serializeReservation = (
  doc: Record<string, any>,
  now = new Date()
) => {
  const r = typeof doc.toObject === "function" ? doc.toObject() : doc;

  const restaurantRef = r.restaurantId as Populated;
  const tableRef = r.tableId as Populated;
  const userRef = r.userId as Populated;

  const restaurant: Record<string, any> | null = isPopulated(restaurantRef) ? restaurantRef : null;
  const table: Record<string, any> | null = isPopulated(tableRef) ? tableRef : null;
  const user: Record<string, any> | null = isPopulated(userRef) ? userRef : null;

  const idOf = (value: Populated) =>
    isPopulated(value) ? String(value._id) : value ? String(value) : undefined;

  return {
    _id: String(r._id),
    restaurantId: idOf(restaurantRef),
    tableId: idOf(tableRef),
    userId: idOf(userRef),
    partySize: r.partySize,
    date: r.date,
    time: r.time,
    startTime: r.startTime,
    endTime: r.endTime,
    durationMinutes: r.durationMinutes,
    status: r.status,
    specialRequests: r.specialRequests,
    cancelledAt: r.cancelledAt,
    cancelledBy: r.cancelledBy,
    cancellationReason: r.cancellationReason,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    isUpcoming: r.status === "confirmed" && new Date(r.startTime) > now,
    ...(restaurant && {
      restaurant: {
        _id: String(restaurant._id),
        name: restaurant.name,
        address: restaurant.address,
        phone: restaurant.phone,
        timezone: restaurant.timezone,
        images: restaurant.images,
        cuisine: restaurant.cuisine,
      },
    }),
    ...(table && {
      table: {
        _id: String(table._id),
        tableNumber: table.tableNumber,
        capacity: table.capacity,
      },
    }),
    ...(user && {
      guest: {
        _id: String(user._id),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
      },
    }),
  };
};

export const RESTAURANT_FIELDS = "name address phone timezone images cuisine";
export const TABLE_FIELDS = "tableNumber capacity";
export const GUEST_FIELDS = "firstName lastName email phone";
