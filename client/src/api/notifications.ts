import api from "./client";

import type { Notification, NotificationResponse } from "../types/notification";

export const notificationApi = {
  getAll: async (): Promise<NotificationResponse> => {
    const response = await api.get("/notifications");

    return response.data;
  },

  getUnreadCount: async (): Promise<number> => {
    const response = await api.get("/notifications/unread-count");

    return response.data.unreadCount;
  },

  markAsRead: async (notificationId: string): Promise<Notification> => {
    const response = await api.patch(`/notifications/${notificationId}/read`);

    return response.data.notification;
  },

  markAllAsRead: async (): Promise<number> => {
    const response = await api.patch("/notifications/read-all");

    return response.data.modifiedCount;
  },
};
