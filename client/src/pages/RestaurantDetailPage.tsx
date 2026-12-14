import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { reservationApi } from "../api/reservations";
import { waitlistApi } from "../api/waitlist";
import { useAuth } from "../context/AuthContext";
import RestaurantReviews from "../components/RestaurantReviews";
import SlotPicker, {
  SlotSelection,
} from "../components/reservations/SlotPicker";
import type { Restaurant } from "../types/restaurant";
import type { Reservation } from "../types/reservation";

import {
  formatDate,
  formatDuration,
  formatTime,
  getApiError,
  todayInZone,
} from "../utils/reservationFormat";

import "../styles/reservations.css";

const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export default function RestaurantDetailPage() {
  const { restaurantId = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const requestsId = useId();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selection, setSelection] = useState<SlotSelection>({
    date: "",
    partySize: 2,
    time: null,
  });

  const [specialRequests, setSpecialRequests] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Reservation | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [waitlistNotice, setWaitlistNotice] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setLoadError(null);
    setLoading(true);
    setConfirmed(null);
    setWaitlistNotice(null);
    setBookingError(null);
    setSpecialRequests("");

    reservationApi
      .getRestaurant(restaurantId)
      .then((data) => {
        if (!current) return;

        setRestaurant(data);
        setSelection((s) => ({
          ...s,
          date: todayInZone(data.timezone),
          time: null,
        }));
      })
      .catch((err) => {
        if (current) {
          setLoadError(getApiError(err, "Restaurant not found."));
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [restaurantId]);

  const handleBook = async () => {
    if (!restaurant || !selection.time || submitting) return;

    setSubmitting(true);
    setBookingError(null);
    setWaitlistNotice(null);

    try {
      const reservation = await reservationApi.create({
        restaurantId: restaurant._id,
        date: selection.date,
        time: selection.time,
        partySize: selection.partySize,
        specialRequests: specialRequests.trim() || undefined,
      });

      setConfirmed(reservation);
    } catch (err) {
      setBookingError(getApiError(err, "Booking failed. Please try again."));
      // Someone may have just taken the slot; show fresh availability
      setRefreshKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinWaitlist = async (time: string) => {
    if (!restaurant || submitting || user?.role !== "customer") {
      return;
    }

    const accepted = window.confirm(
      `Join the waitlist for ${restaurant.name} on ${formatDate(
        selection.date,
      )} at ${formatTime(time)} for ${
        selection.partySize
      } guest(s)? A reservation will automatically be created if a suitable table becomes available.`,
    );

    if (!accepted) return;

    setSubmitting(true);
    setBookingError(null);
    setWaitlistNotice(null);

    try {
      await waitlistApi.join({
        restaurantId: restaurant._id,
        date: selection.date,
        time,
        partySize: selection.partySize,
      });

      setSelection((current) => ({
        ...current,
        time: null,
      }));

      setWaitlistNotice(
        `You joined the waitlist for ${formatDate(
          selection.date,
        )} at ${formatTime(time)}. We will notify you if a reservation is confirmed.`,
      );
    } catch (err) {
      setBookingError(getApiError(err, "Could not join the waitlist."));
      setRefreshKey((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const startOver = () => {
    setConfirmed(null);
    setSpecialRequests("");
    setWaitlistNotice(null);
    setSelection((s) => ({ ...s, time: null }));
    setRefreshKey((k) => k + 1);
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (loadError || !restaurant) {
    return (
      <div className="reservations-page">
        <div className="alert alert-error">
          {loadError ?? "Restaurant not found."}
        </div>

        <Link to="/restaurants">← Back to restaurants</Link>
      </div>
    );
  }

  const canBook = user?.role === "customer";

  return (
    <div className="reservations-page">
      <Link to="/restaurants" className="back-link">
        ← All restaurants
      </Link>

      <div className="restaurant-detail">
        <section className="reservation-card restaurant-info">
          {restaurant.images[0] && (
            <img
              src={restaurant.images[0]}
              alt=""
              className="restaurant-hero"
            />
          )}

          <h1>{restaurant.name}</h1>

          <p className="reservation-muted">
            {restaurant.cuisine.join(" · ")} ·{" "}
            {"$".repeat(restaurant.priceRange)}
          </p>

          {restaurant.description && <p>{restaurant.description}</p>}

          <dl className="restaurant-facts">
            <dt>Address</dt>
            <dd>
              {restaurant.address.street}, {restaurant.address.city},{" "}
              {restaurant.address.state} {restaurant.address.zipCode}
            </dd>

            <dt>Phone</dt>
            <dd>{restaurant.phone}</dd>

            <dt>Reservations</dt>
            <dd>{formatDuration(restaurant.reservationDuration)} seating</dd>
          </dl>

          <h2 className="restaurant-hours-title">Hours</h2>

          <ul className="restaurant-hours">
            {[...restaurant.businessHours]
              .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
              .map((day) => (
                <li key={day.dayOfWeek}>
                  <span>{dayNames[day.dayOfWeek]}</span>

                  <span>
                    {day.isClosed
                      ? "Closed"
                      : day.periods
                          .map(
                            (p) =>
                              `${formatTime(p.open)} – ${formatTime(p.close)}`,
                          )
                          .join(", ")}
                  </span>
                </li>
              ))}
          </ul>
        </section>

        <section
          className="reservation-card booking-panel"
          aria-labelledby="booking-title"
        >
          {confirmed ? (
            <div className="booking-confirmation" role="status">
              <h2 id="booking-title">You're booked!</h2>

              <p className="booking-confirmation-when">
                {formatDate(confirmed.date)} at {formatTime(confirmed.time)}
              </p>

              <p>
                Party of {confirmed.partySize}
                {confirmed.table && <> · Table {confirmed.table.tableNumber}</>}
              </p>

              {confirmed.specialRequests && (
                <p className="reservation-muted">
                  “{confirmed.specialRequests}”
                </p>
              )}

              <div className="booking-actions">
                <Link to="/reservations" className="btn btn-primary">
                  View my reservations
                </Link>

                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={startOver}
                >
                  Book another
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2 id="booking-title">Book a table</h2>

              {selection.date && (
                <SlotPicker
                  restaurantId={restaurant._id}
                  timezone={restaurant.timezone}
                  value={selection}
                  onChange={(value) => {
                    setSelection(value);
                    setBookingError(null);
                    setWaitlistNotice(null);
                  }}
                  disabled={submitting}
                  refreshKey={refreshKey}
                  onJoinWaitlist={canBook ? handleJoinWaitlist : undefined}
                />
              )}

              {canBook ? (
                <>
                  <div className="form-group">
                    <label htmlFor={requestsId}>
                      Special requests (optional)
                    </label>

                    <textarea
                      className="reservation-textarea"
                      id={requestsId}
                      value={specialRequests}
                      maxLength={500}
                      rows={3}
                      placeholder="Allergies, high chair, celebration..."
                      onChange={(event) =>
                        setSpecialRequests(event.target.value)
                      }
                      disabled={submitting}
                    />
                  </div>

                  {waitlistNotice && (
                    <div className="alert alert-success" role="status">
                      <p>{waitlistNotice}</p>

                      <Link to="/waitlist">View my waitlist</Link>
                    </div>
                  )}

                  {bookingError && (
                    <div className="alert alert-error" role="alert">
                      {bookingError}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary booking-submit"
                    disabled={!selection.time || submitting}
                    onClick={handleBook}
                  >
                    {submitting
                      ? "Processing..."
                      : selection.time
                        ? `Reserve ${formatTime(selection.time)} for ${selection.partySize}`
                        : "Select a time"}
                  </button>
                </>
              ) : user ? (
                <p className="booking-signin">
                  Owner accounts can't make reservations. Sign in with a
                  customer account to book.
                </p>
              ) : (
                <p className="booking-signin">
                  <Link to="/login">Sign in</Link> or{" "}
                  <Link to="/register">create an account</Link> to book.
                </p>
              )}
            </>
          )}
        </section>
      </div>

      {!authLoading && (
        <RestaurantReviews
          key={`${restaurant._id}-${user?._id}`}
          restaurantId={restaurant._id}
        />
      )}
    </div>
  );
}
