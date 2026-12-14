export type NotificationType =
  | "waitlist_joined"
  | "waitlist_promoted"
  | "waitlist_cancelled"
  | "waitlist_expired";

export interface Notification {
  _id: string;
  userId: string;
  waitlistId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationResponse {
  notifications: Notification[];
  unreadCount: number;
}
