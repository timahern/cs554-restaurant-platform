import api from "./client";

import type { Restaurant } from "../types/restaurant";
import type {
  Availability,
  CreateReservationInput,
  ModifyReservationInput,
  Reservation,
  ReservationStatus,
  RestaurantDayReservations,
} from "../types/reservation";

export const reservationApi = {
  // Public restaurant listing (Part 5 search may replace this)
  getRestaurants: async (): Promise<Restaurant[]> => {
    const response = await api.get("/restaurants");
    return response.data.restaurants;
  },

  getRestaurant: async (restaurantId: string): Promise<Restaurant> => {
    const response = await api.get(`/restaurants/${restaurantId}`);
    return response.data.restaurant;
  },

  getAvailability: async (
    restaurantId: string,
    date: string,
    partySize: number,
    excludeReservationId?: string
  ): Promise<Availability> => {
    const response = await api.get(`/restaurants/${restaurantId}/availability`, {
      params: { date, partySize, excludeReservationId },
    });
    return response.data.availability;
  },

  create: async (data: CreateReservationInput): Promise<Reservation> => {
    const response = await api.post("/reservations", data);
    return response.data.reservation;
  },

  getMine: async (
    scope: "upcoming" | "past" | "all" = "all"
  ): Promise<Reservation[]> => {
    const response = await api.get("/reservations/mine", { params: { scope } });
    return response.data.reservations;
  },

  get: async (reservationId: string): Promise<Reservation> => {
    const response = await api.get(`/reservations/${reservationId}`);
    return response.data.reservation;
  },

  modify: async (
    reservationId: string,
    data: ModifyReservationInput
  ): Promise<Reservation> => {
    const response = await api.put(`/reservations/${reservationId}`, data);
    return response.data.reservation;
  },

  cancel: async (reservationId: string, reason?: string): Promise<Reservation> => {
    const response = await api.patch(`/reservations/${reservationId}/cancel`, {
      reason: reason || undefined,
    });
    return response.data.reservation;
  },

  // Owner
  getForRestaurant: async (
    restaurantId: string,
    date?: string,
    status?: ReservationStatus
  ): Promise<RestaurantDayReservations> => {
    const response = await api.get(`/restaurants/${restaurantId}/reservations`, {
      params: { date, status },
    });
    return response.data;
  },

  setOutcome: async (
    reservationId: string,
    status: "completed" | "no_show" | "confirmed"
  ): Promise<Reservation> => {
    const response = await api.patch(`/reservations/${reservationId}/status`, { status });
    return response.data.reservation;
  },

  reassignTable: async (reservationId: string, tableId: string): Promise<Reservation> => {
    const response = await api.patch(`/reservations/${reservationId}/table`, { tableId });
    return response.data.reservation;
  },
};
