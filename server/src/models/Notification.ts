
import mongoose, { Schema, Document, Types } from "mongoose";

export const NOTIFICATION_TYPES = [
  "waitlist_joined",
  "waitlist_promoted",
  "waitlist_cancelled",
  "waitlist_expired",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotificationDocument extends Document {
  userId: Types.ObjectId;
  waitlistId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotificationDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    waitlistId: {
      type: Schema.Types.ObjectId,
      ref: "Waitlist",
      required: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Retrieve a customer's notifications, newest one first
notificationSchema.index({
  userId: 1,
  createdAt: -1,
});

// Retrieve unread notifications efficiently
notificationSchema.index({
  userId: 1,
  isRead: 1,
});

// Prevent duplicate notification for the same waitlist event
notificationSchema.index(
  { waitlistId: 1, type: 1 },
  { unique: true }
);

const Notification = mongoose.model<INotificationDocument>(
  "Notification",
  notificationSchema
);

export default Notification;
