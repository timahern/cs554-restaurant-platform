import Notification, { NotificationType } from "../models/Notification";
import { IWaitlistDocument } from "../models/Waitlist";
import Restaurant from "../models/Restaurant";
import { ReservationError } from "./reservationService";
import { sendWaitlistEmail } from "./emailService";

export const createWaitlistNotification = async (
  entry: IWaitlistDocument,
  type: NotificationType,
) => {
  try {
    const restaurant = await Restaurant.findById(entry.restaurantId).select(
      "name",
    );

    const restaurantName = restaurant?.name ?? "the restaurant";

    const details = `${restaurantName} on ${entry.date} at ${entry.time} for ${entry.partySize} guest(s)`;

    const messages: Record<
      NotificationType,
      { title: string; message: string }
    > = {
      waitlist_joined: {
        title: "You joined the waitlist",
        message: `You joined the waitlist at ${details}.`,
      },
      waitlist_promoted: {
        title: "Your reservation is confirmed!",
        message: `A table became available at ${details}. Your reservation has been confirmed.`,
      },
      waitlist_cancelled: {
        title: "Waitlist entry cancelled",
        message: `Your waitlist request at ${details} has been cancelled.`,
      },
      waitlist_expired: {
        title: "Waitlist entry expired",
        message: `Your waitlist request at ${details} has expired.`,
      },
    };

    const content = messages[type];

    const result = await Notification.updateOne(
      {
        waitlistId: entry._id,
        type,
      },
      {
        $setOnInsert: {
          userId: entry.userId,
          waitlistId: entry._id,
          type,
          title: content.title,
          message: content.message,
          isRead: false,
        },
      },
      {
        upsert: true,
        runValidators: true,
      },
    );

    if (result.upsertedCount === 1) {
      void sendWaitlistEmail(
        String(entry.userId),
        content.title,
        content.message,
      );
    }
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) {
      console.error("Failed to create notification:", error);
    }
  }
};

export const getNotifications = async (userId: string) => {
  const notifications = await Notification.find({ userId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(100);

  const unreadCount = await Notification.countDocuments({
    userId,
    isRead: false,
  });

  return { notifications, unreadCount };
};

export const getUnreadCount = async (userId: string) => {
  return Notification.countDocuments({
    userId,
    isRead: false,
  });
};

export const markNotificationAsRead = async (
  notificationId: string,
  userId: string,
) => {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: notificationId,
      userId,
    },
    {
      $set: { isRead: true },
    },
    {
      new: true,
    },
  );

  if (!notification) {
    throw new ReservationError(404, "Notification not found");
  }

  return notification;
};

export const markAllNotificationsAsRead = async (userId: string) => {
  const result = await Notification.updateMany(
    {
      userId,
      isRead: false,
    },
    {
      $set: { isRead: true },
    },
  );

  return result.modifiedCount;
};
 

