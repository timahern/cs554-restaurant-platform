import { EventEmitter } from "events";
import type { IReservationDocument } from "../models/Reservation";

// Reservation lifecycle events.
//
// Other modules (e.g. Part 4 waitlist & notifications) can subscribe
// without the reservation code needing to know about them:
//
//   import { reservationEvents } from "../services/reservationEvents";
//   reservationEvents.on("reservation:cancelled", ({ reservation }) => { ... });
//
// Events are emitted after the change has been saved and the restaurant
// lock has been released, so listeners may safely create new reservations.

export interface ReservationEventMap {
  "reservation:created": { reservation: IReservationDocument };
  "reservation:modified": {
    reservation: IReservationDocument;
    previous: { date: string; time: string; partySize: number; tableId: string };
  };
  "reservation:cancelled": {
    reservation: IReservationDocument;
    cancelledBy: "customer" | "restaurant";
  };
  "reservation:statusChanged": { reservation: IReservationDocument };
}

class ReservationEventEmitter extends EventEmitter {
  emit<K extends keyof ReservationEventMap>(
    event: K,
    payload: ReservationEventMap[K]
  ): boolean {
    return super.emit(event, payload);
  }

  on<K extends keyof ReservationEventMap>(
    event: K,
    listener: (payload: ReservationEventMap[K]) => void
  ): this {
    return super.on(event, listener);
  }
}

export const reservationEvents = new ReservationEventEmitter();

// Listeners run on the next tick; a failing listener never breaks
// the request that triggered it.
export const emitReservationEvent = <K extends keyof ReservationEventMap>(
  event: K,
  payload: ReservationEventMap[K]
): void => {
  setImmediate(() => {
    try {
      reservationEvents.emit(event, payload);
    } catch (error) {
      console.error(`Reservation event "${event}" listener failed:`, error);
    }
  });
};
