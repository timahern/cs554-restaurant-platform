
import mongoose, { Schema, Document, Types } from "mongoose";

export const WAITLIST_STATUSES = [
  "waiting",
  "processing",
  "promoted",
  "cancelled",
  "expired",
] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export interface IWaitlistDocument extends Document {
  userId: Types.ObjectId;
  restaurantId: Types.ObjectId;
  date: string;
  time: string;
  partySize: number;
  status: WaitlistStatus;
  reservationId?: Types.ObjectId;
  promotedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const waitlistSchema = new Schema<IWaitlistDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      immutable: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format"],
    },
    time: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format"],
    },
    partySize: {
      type: Number,
      required: true,
      min: [1, "Party size must be at least 1"],
      max: [50, "Party size cannot exceed 50"],
      validate: {
        validator: Number.isInteger,
        message: "Party size must be an integer",
      },
    },
    status: {
      type: String,
      enum: WAITLIST_STATUSES,
      default: "waiting",
    },
    reservationId: {
      type: Schema.Types.ObjectId,
      ref: "Reservation",
    },
    promotedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active waitlist entries for the same slot
waitlistSchema.index(
  { userId: 1, restaurantId: 1, date: 1, time: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["waiting", "processing"] },
    },
  }
);

// Find eligible entries in the order they joined
waitlistSchema.index({
  restaurantId: 1,
  date: 1,
  status: 1,
  createdAt: 1,
});

// Retrieve custmer waitlist entries
waitlistSchema.index({
  userId: 1,
  createdAt: -1,
});

const Waitlist = mongoose.model<IWaitlistDocument>(
  "Waitlist",
  waitlistSchema
);

export default Waitlist;
