import type { Restaurant } from "./restaurant";

export type WaitlistStatus =
  | "waiting"
  | "processing"
  | "promoted"
  | "cancelled"
  | "expired";

export type WaitlistRestaurant = Pick<
  Restaurant,
  "_id" | "name" | "address" | "timezone" | "images"
>;

export interface WaitlistEntry {
  _id: string;
  userId: string;
  restaurantId: string;
  date: string;
  time: string;
  partySize: number;
  status: WaitlistStatus;
  reservationId?: string;
  promotedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MyWaitlistEntry extends Omit<WaitlistEntry, "restaurantId"> {
  restaurantId: WaitlistRestaurant | null;
}

export interface JoinWaitlistInput {
  restaurantId: string;
  date: string;
  time: string;
  partySize: number;
}

export const waitlistStatusLabels: Record<WaitlistStatus, string> = {
  waiting: "Waiting",
  processing: "Processing",
  promoted: "Promoted",
  cancelled: "Cancelled",
  expired: "Expired",
};
export interface WaitlistGuest {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

export interface OwnerWaitlistEntry extends Omit<WaitlistEntry, "userId"> {
  userId: WaitlistGuest | null;
}
