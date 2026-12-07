import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";

import { reservationApi } from "../api/reservations";
import DashboardModal from "../components/dashboard/DashboardModal";
import SlotPicker, { SlotSelection } from "../components/reservations/SlotPicker";
import type { Reservation } from "../types/reservation";
import {
  formatDate,
  formatTime,
  getApiError,
  statusLabels,
} from "../utils/reservationFormat";

import "../styles/dashboard.css";
import "../styles/reservations.css";

type Tab = "upcoming" | "past";

export default function MyReservationsPage() {
  const [tab, setTab] = useState<Tab>("upcoming");
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editing, setEditing] = useState<Reservation | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = useCallback(async (scope: Tab) => {
    setLoading(true);
    setError(null);
    try {
      setReservations(await reservationApi.getMine(scope));
    } catch (err) {
      setError(getApiError(err, "Failed to load reservations."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(tab);
  }, [tab, load]);

  const handleCancel = async (reservation: Reservation) => {
    const when = `${formatDate(reservation.date)} at ${formatTime(reservation.time)}`;
    if (!window.confirm(`Cancel your reservation at ${reservation.restaurant?.name} on ${when}?`)) {
      return;
    }

    setCancellingId(reservation._id);
    setNotice(null);
    setError(null);
    try {
      await reservationApi.cancel(reservation._id);
      setNotice("Reservation cancelled.");
      await load(tab);
    } catch (err) {
      setError(getApiError(err, "Could not cancel the reservation."));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="reservations-page">
      <header className="reservations-page-header">
        <h1>My Reservations</h1>
        <Link to="/restaurants" className="btn btn-primary">
          + New reservation
        </Link>
      </header>

      <div className="reservation-tabs" role="tablist">
        {(["upcoming", "past"] as Tab[]).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={`reservation-tab ${tab === value ? "active" : ""}`}
            onClick={() => {
              setNotice(null);
              setTab(value);
            }}
          >
            {value === "upcoming" ? "Upcoming" : "Past & cancelled"}
          </button>
        ))}
      </div>

      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading">Loading…</div>
      ) : reservations.length === 0 ? (
        <div className="reservation-card reservation-empty">
          <p>
            {tab === "upcoming"
              ? "You have no upcoming reservations."
              : "No past reservations yet."}
          </p>
          {tab === "upcoming" && <Link to="/restaurants">Find a restaurant →</Link>}
        </div>
      ) : (
        <ul className="reservation-list">
          {reservations.map((reservation) => (
            <li key={reservation._id} className="reservation-card reservation-item">
              <div className="reservation-item-when">
                <span className="reservation-item-date">{formatDate(reservation.date)}</span>
                <span className="reservation-item-time">{formatTime(reservation.time)}</span>
              </div>

              <div className="reservation-item-body">
                <h2>
                  {reservation.restaurant ? (
                    <Link to={`/restaurants/${reservation.restaurant._id}`}>
                      {reservation.restaurant.name}
                    </Link>
                  ) : (
                    "Restaurant"
                  )}
                </h2>
                <p className="reservation-muted">
                  Party of {reservation.partySize}
                  {reservation.table && <> · Table {reservation.table.tableNumber}</>}
                  {reservation.restaurant && <> · {reservation.restaurant.address.city}</>}
                </p>
                {reservation.specialRequests && (
                  <p className="reservation-requests">“{reservation.specialRequests}”</p>
                )}
                {reservation.status === "cancelled" && reservation.cancelledBy === "restaurant" && (
                  <p className="reservation-muted">
                    Cancelled by the restaurant
                    {reservation.cancellationReason && `: ${reservation.cancellationReason}`}
                  </p>
                )}
              </div>

              <div className="reservation-item-side">
                <span className={`reservation-status status-${reservation.status}`}>
                  {statusLabels[reservation.status]}
                </span>

                {reservation.isUpcoming && (
                  <div className="reservation-item-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => {
                        setNotice(null);
                        setEditing(reservation);
                      }}
                      disabled={cancellingId !== null}
                    >
                      Modify
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-small btn-danger-outline"
                      onClick={() => handleCancel(reservation)}
                      disabled={cancellingId !== null}
                    >
                      {cancellingId === reservation._id ? "Cancelling…" : "Cancel"}
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ModifyReservationModal
          reservation={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            setNotice("Reservation updated.");
            await load(tab);
          }}
        />
      )}
    </div>
  );
}

function ModifyReservationModal({
  reservation,
  onClose,
  onSaved,
}: {
  reservation: Reservation;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const requestsId = useId();

  const [selection, setSelection] = useState<SlotSelection>({
    date: reservation.date,
    partySize: reservation.partySize,
    time: reservation.time,
  });
  const [specialRequests, setSpecialRequests] = useState(reservation.specialRequests);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const unchanged =
    selection.date === reservation.date &&
    selection.time === reservation.time &&
    selection.partySize === reservation.partySize &&
    specialRequests.trim() === reservation.specialRequests;

  const handleSave = async () => {
    if (!selection.time || submitting || unchanged) return;

    setSubmitting(true);
    setError(null);
    try {
      await reservationApi.modify(reservation._id, {
        date: selection.date,
        time: selection.time,
        partySize: selection.partySize,
        specialRequests: specialRequests.trim(),
      });
      await onSaved();
    } catch (err) {
      setError(getApiError(err, "Could not update the reservation."));
      setRefreshKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardModal
      title={`Modify reservation${reservation.restaurant ? ` at ${reservation.restaurant.name}` : ""}`}
      onClose={onClose}
      submitting={submitting}
      wide
    >
      <p className="dashboard-muted">
        Currently {formatDate(reservation.date)} at {formatTime(reservation.time)} for{" "}
        {reservation.partySize}. If the new time isn't available, your original booking is kept.
      </p>

      <SlotPicker
        restaurantId={reservation.restaurantId}
        timezone={reservation.restaurant?.timezone ?? "America/New_York"}
        value={selection}
        onChange={setSelection}
        excludeReservationId={reservation._id}
        disabled={submitting}
        refreshKey={refreshKey}
      />

      <div className="form-group">
        <label htmlFor={requestsId}>Special requests</label>
        <textarea
          className="reservation-textarea"
          id={requestsId}
          value={specialRequests}
          maxLength={500}
          rows={3}
          onChange={(event) => setSpecialRequests(event.target.value)}
          disabled={submitting}
        />
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="dashboard-form-actions">
        <button type="button" className="btn btn-outline" onClick={onClose} disabled={submitting}>
          Keep current booking
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSave}
          disabled={!selection.time || unchanged || submitting}
        >
          {submitting ? "Saving…" : "Save changes"}
        </button>
      </div>
    </DashboardModal>
  );
}
