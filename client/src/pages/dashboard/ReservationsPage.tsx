import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { useRestaurant } from "../../context/RestaurantContext";
import { reservationApi } from "../../api/reservations";
import { restaurantApi } from "../../api/restaurants";
import type { RestaurantTable } from "../../types/restaurant";
import type {
  Reservation,
  ReservationStatus,
  RestaurantDayReservations,
} from "../../types/reservation";
import {
  addDays,
  formatDate,
  formatTime,
  getApiError,
  statusLabels,
  todayInZone,
  zoneAbbreviation,
} from "../../utils/reservationFormat";

import "../../styles/reservations.css";

const REFRESH_INTERVAL_MS = 60_000;

export default function ReservationsPage() {
  const { selectedRestaurant } = useRestaurant();

  if (!selectedRestaurant) {
    return (
      <div className="dashboard-card dashboard-empty">
        <h2>No restaurant selected</h2>
        <p>Create a restaurant to start taking reservations.</p>
        <Link to="/dashboard/create" className="btn btn-primary">
          + Create Restaurant
        </Link>
      </div>
    );
  }

  // Remount when switching restaurants so state starts clean
  return (
    <RestaurantReservations
      key={selectedRestaurant._id}
      restaurantId={selectedRestaurant._id}
      restaurantName={selectedRestaurant.name}
      timezone={selectedRestaurant.timezone}
      isActive={selectedRestaurant.isActive}
    />
  );
}

function RestaurantReservations({
  restaurantId,
  restaurantName,
  timezone,
  isActive,
}: {
  restaurantId: string;
  restaurantName: string;
  timezone: string;
  isActive: boolean;
}) {
  const today = todayInZone(timezone);

  const [date, setDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<ReservationStatus | "">("");
  const [data, setData] = useState<RestaurantDayReservations | null>(null);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const requestId = useRef(0);

  const load = useCallback(
    async (background = false) => {
      const current = ++requestId.current;
      if (!background) {
        setLoading(true);
        setError(null);
      }
      try {
        const [day, tableList] = await Promise.all([
          reservationApi.getForRestaurant(restaurantId, date, statusFilter || undefined),
          restaurantApi.getTables(restaurantId),
        ]);
        if (current !== requestId.current) return;
        setData(day);
        setTables(tableList);
      } catch (err) {
        if (current !== requestId.current) return;
        if (!background) setError(getApiError(err, "Failed to load reservations."));
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    },
    [restaurantId, date, statusFilter]
  );

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(true), REFRESH_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      requestId.current++;
    };
  }, [load]);

  const runAction = async (
    reservation: Reservation,
    action: () => Promise<unknown>,
    message: string
  ) => {
    setBusyId(reservation._id);
    setActionError(null);
    setSuccess(null);
    try {
      await action();
      setSuccess(message);
      await load(true);
    } catch (err) {
      setActionError(getApiError(err, "That action could not be completed."));
    } finally {
      setBusyId(null);
    }
  };

  const guestName = (r: Reservation) =>
    r.guest ? `${r.guest.firstName} ${r.guest.lastName}` : "Guest";

  const handleCancel = (r: Reservation) => {
    const reason = window.prompt(
      `Cancel ${guestName(r)}'s reservation at ${formatTime(r.time)}?\n\nOptional reason shown to the guest:`
    );
    if (reason === null) return;
    void runAction(
      r,
      () => reservationApi.cancel(r._id, reason.trim()),
      `Cancelled ${guestName(r)}'s reservation.`
    );
  };

  const handleOutcome = (r: Reservation, status: "completed" | "no_show" | "confirmed") => {
    const messages = {
      completed: `Marked ${guestName(r)} as completed.`,
      no_show: `Marked ${guestName(r)} as a no-show.`,
      confirmed: `Restored ${guestName(r)}'s reservation to confirmed.`,
    };
    void runAction(r, () => reservationApi.setOutcome(r._id, status), messages[status]);
  };

  const handleReassign = (r: Reservation, tableId: string) => {
    const table = tables.find((t) => t._id === tableId);
    if (!table || tableId === r.tableId) return;
    if (!window.confirm(`Move ${guestName(r)} to table ${table.tableNumber}?`)) return;
    void runAction(
      r,
      () => reservationApi.reassignTable(r._id, tableId),
      `Moved ${guestName(r)} to table ${table.tableNumber}.`
    );
  };

  const now = Date.now();
  const summary = data?.summary;

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Reservations</h1>
        <p>
          Bookings for {restaurantName}. Times in {zoneAbbreviation(timezone)}.
        </p>
      </header>

      {!isActive && (
        <div className="dashboard-notice">
          This restaurant is inactive, so customers can't book it. Activate it from Restaurant
          Settings to start taking reservations.
        </div>
      )}

      <section className="dashboard-card">
        <div className="reservation-toolbar">
          <div className="reservation-date-nav">
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => setDate((d) => addDays(d, -1))}
              aria-label="Previous day"
            >
              ←
            </button>
            <input
              type="date"
              value={date}
              onChange={(event) => event.target.value && setDate(event.target.value)}
              aria-label="Reservation date"
            />
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => setDate((d) => addDays(d, 1))}
              aria-label="Next day"
            >
              →
            </button>
            {date !== today && (
              <button
                type="button"
                className="btn btn-outline btn-small"
                onClick={() => setDate(today)}
              >
                Today
              </button>
            )}
          </div>

          <label className="reservation-filter">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as ReservationStatus | "")}
            >
              <option value="">All</option>
              {(Object.keys(statusLabels) as ReservationStatus[]).map((s) => (
                <option key={s} value={s}>
                  {statusLabels[s]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <h2 className="reservation-day-title">{formatDate(date)}</h2>

        {summary && (
          <div className="dashboard-stats reservation-stats">
            <div className="dashboard-stat-card">
              <span>Expected covers</span>
              <strong>{summary.expectedCovers}</strong>
            </div>
            <div className="dashboard-stat-card">
              <span>Confirmed</span>
              <strong>{summary.confirmed}</strong>
            </div>
            <div className="dashboard-stat-card">
              <span>Completed</span>
              <strong>{summary.completed}</strong>
            </div>
            <div className="dashboard-stat-card">
              <span>No-shows</span>
              <strong>{summary.no_show}</strong>
            </div>
            <div className="dashboard-stat-card">
              <span>Cancelled</span>
              <strong>{summary.cancelled}</strong>
            </div>
          </div>
        )}

        {success && (
          <div className="alert alert-success" role="status">
            {success}
          </div>
        )}
        {actionError && (
          <div className="alert alert-error" role="alert">
            {actionError}
          </div>
        )}
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading && !data ? (
          <div className="loading">Loading reservations…</div>
        ) : data && data.reservations.length === 0 ? (
          <p className="dashboard-muted reservation-none">
            No {statusFilter ? statusLabels[statusFilter].toLowerCase() + " " : ""}reservations on
            this day.
          </p>
        ) : (
          data && (
            <div className="table-list-wrapper">
              <table className="management-table reservation-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Guest</th>
                    <th>Party</th>
                    <th>Table</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reservations.map((r) => {
                    const started = new Date(r.startTime).getTime() <= now;
                    const ended = new Date(r.endTime).getTime() <= now;
                    const busy = busyId !== null;
                    const fittingTables = tables.filter(
                      (t) => (t.isActive && t.capacity >= r.partySize) || t._id === r.tableId
                    );

                    return (
                      <tr key={r._id} className={r.status === "cancelled" ? "row-muted" : ""}>
                        <td className="reservation-time-cell">{formatTime(r.time)}</td>
                        <td>
                          <strong>{guestName(r)}</strong>
                          {r.guest && (
                            <div className="reservation-contact">
                              {r.guest.phone || r.guest.email}
                            </div>
                          )}
                          {r.specialRequests && (
                            <div className="reservation-requests">“{r.specialRequests}”</div>
                          )}
                          {r.status === "cancelled" && r.cancellationReason && (
                            <div className="reservation-contact">
                              Reason: {r.cancellationReason}
                            </div>
                          )}
                        </td>
                        <td>{r.partySize}</td>
                        <td>
                          {r.status === "confirmed" && !ended ? (
                            <select
                              value={r.tableId}
                              onChange={(event) => handleReassign(r, event.target.value)}
                              disabled={busy}
                              aria-label={`Table for ${guestName(r)}`}
                            >
                              {fittingTables.map((t) => (
                                <option key={t._id} value={t._id}>
                                  {t.tableNumber} (seats {t.capacity})
                                </option>
                              ))}
                            </select>
                          ) : (
                            r.table?.tableNumber ?? "—"
                          )}
                        </td>
                        <td>
                          <span className={`reservation-status status-${r.status}`}>
                            {statusLabels[r.status]}
                          </span>
                          {r.status === "cancelled" && r.cancelledBy && (
                            <div className="reservation-contact">by {r.cancelledBy}</div>
                          )}
                        </td>
                        <td>
                          <div className="table-row-actions">
                            {r.status === "confirmed" && started && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-small"
                                  disabled={busy}
                                  onClick={() => handleOutcome(r, "completed")}
                                >
                                  Completed
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-small"
                                  disabled={busy}
                                  onClick={() => handleOutcome(r, "no_show")}
                                >
                                  No-show
                                </button>
                              </>
                            )}
                            {(r.status === "completed" || r.status === "no_show") && (
                              <button
                                type="button"
                                className="btn btn-outline btn-small"
                                disabled={busy}
                                onClick={() => handleOutcome(r, "confirmed")}
                              >
                                Undo
                              </button>
                            )}
                            {r.status === "confirmed" && (
                              <button
                                type="button"
                                className="btn btn-outline btn-small table-delete-button"
                                disabled={busy}
                                onClick={() => handleCancel(r)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>
    </div>
  );
}
