import mongoose, { Schema, Document, Types } from "mongoose";

export const RESERVATION_STATUSES = [
  "confirmed",
  "cancelled",
  "completed",
  "no_show",
] as const;

export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

// Only confirmed reservations hold a table. Cancelled, completed and
// no-show reservations free the table for other bookings.
export const BLOCKING_STATUSES: ReservationStatus[] = ["confirmed"];

export interface IReservationDocument extends Document {
  restaurantId: Types.ObjectId;
  tableId: Types.ObjectId;
  userId: Types.ObjectId;
  partySize: number;
  // Local wall-clock date and time in the restaurant's time zone
  date: string;
  time: string;
  // Absolute instants used for overlap checks
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
  status: ReservationStatus;
  specialRequests: string;
  cancelledAt?: Date;
  cancelledBy?: "customer" | "restaurant";
  cancellationReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const reservationSchema = new Schema<IReservationDocument>(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      immutable: true,
    },
    tableId: {
      type: Schema.Types.ObjectId,
      ref: "Table",
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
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
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
      validate: {
        validator: function (this: IReservationDocument, value: Date) {
          return !this.startTime || value > this.startTime;
        },
        message: "End time must be after start time",
      },
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: RESERVATION_STATUSES,
      default: "confirmed",
    },
    specialRequests: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Special requests cannot exceed 500 characters"],
    },
    cancelledAt: Date,
    cancelledBy: {
      type: String,
      enum: ["customer", "restaurant"],
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [300, "Cancellation reason cannot exceed 300 characters"],
    },
  },
  {
    timestamps: true,
  }
);

// Overlap checks for a table
reservationSchema.index({ tableId: 1, status: 1, startTime: 1, endTime: 1 });
// Owner day view
reservationSchema.index({ restaurantId: 1, date: 1, startTime: 1 });
// Upcoming reservations for a restaurant (integration checks)
reservationSchema.index({ restaurantId: 1, status: 1, startTime: 1 });
// Customer's reservation list
reservationSchema.index({ userId: 1, startTime: -1 });

const Reservation = mongoose.model<IReservationDocument>(
  "Reservation",
  reservationSchema
);

export default Reservation;
