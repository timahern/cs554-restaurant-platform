
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { Link } from "react-router-dom";

import { useRestaurant } from "../../context/RestaurantContext";
import { waitlistApi } from "../../api/waitlist";

import type {
  OwnerWaitlistEntry,
  WaitlistStatus,
} from "../../types/waitlist";

import { waitlistStatusLabels } from "../../types/waitlist";

import {
  formatDate,
  formatTime,
  getApiError,
  zoneAbbreviation,
} from "../../utils/reservationFormat";

import "../../styles/reservations.css";
import "../../styles/waitlist.css";

export default function WaitlistPage() {
  const { selectedRestaurant, loading } = useRestaurant();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (!selectedRestaurant) {
    return (
      <div className="dashboard-card dashboard-empty">
        <h2>No restaurant selected</h2>

        <p>Create a restaurant to start managing waitlists.</p>

        <Link to="/dashboard/create" className="btn btn-primary">
          + Create Restaurant
        </Link>
      </div>
    );
  }

  return (
    <RestaurantWaitlist
      key={selectedRestaurant._id}
      restaurantId={selectedRestaurant._id}
      restaurantName={selectedRestaurant.name}
      timezone={selectedRestaurant.timezone}
    />
  );
}

interface RestaurantWaitlistProps {
  restaurantId: string;
  restaurantName: string;
  timezone: string;
}

function RestaurantWaitlist({
  restaurantId,
  restaurantName,
  timezone,
}: RestaurantWaitlistProps) {
  const [entries, setEntries] = useState<OwnerWaitlistEntry[]>([]);
  const [date, setDate] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<WaitlistStatus | "">("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const requestId = useRef(0);

  const load = useCallback(async () => {
    const current = ++requestId.current;

    setLoading(true);
    setError(null);

    try {
      const data = await waitlistApi.getForRestaurant(
        restaurantId,
        date || undefined,
      );

      if (current !== requestId.current) return;

      setEntries(data);
    } catch (err) {
      if (current !== requestId.current) return;

      setEntries([]);

      setError(
        getApiError(err, "Failed to load waitlist entries."),
      );
    } finally {
      if (current === requestId.current) {
        setLoading(false);
      }
    }
  }, [restaurantId, date]);

  useEffect(() => {
    void load();

    return () => {
      requestId.current++;
    };
  }, [load]);

  const filteredEntries = entries.filter(
    (entry) =>
      !statusFilter || entry.status === statusFilter,
  );

  const summary = {
    total: entries.length,
    waiting: entries.filter(
      (entry) => entry.status === "waiting",
    ).length,
    processing: entries.filter(
      (entry) => entry.status === "processing",
    ).length,
    promoted: entries.filter(
      (entry) => entry.status === "promoted",
    ).length,
    cancelled: entries.filter(
      (entry) => entry.status === "cancelled",
    ).length,
    expired: entries.filter(
      (entry) => entry.status === "expired",
    ).length,
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString(undefined, {
      timeZone: timezone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Waitlist</h1>

        <p>
          Waitlist requests for {restaurantName}.
          Times in {zoneAbbreviation(timezone)}.
        </p>
      </header>

      <section className="dashboard-card">
        <div className="waitlist-owner-toolbar">
          <div className="form-group">
            <label htmlFor="waitlist-date">
              Reservation date
            </label>

            <input
              id="waitlist-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="waitlist-status">
              Status
            </label>

            <select
              id="waitlist-status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as WaitlistStatus | "",
                )
              }
            >
              <option value="">All statuses</option>

              {(
                Object.keys(
                  waitlistStatusLabels,
                ) as WaitlistStatus[]
              ).map((status) => (
                <option key={status} value={status}>
                  {waitlistStatusLabels[status]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setDate("");
              setStatusFilter("");
            }}
            disabled={loading}
          >
            Clear filters
          </button>

          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void load()}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        <h2 className="reservation-day-title">
          {date ? formatDate(date) : "All dates"}
        </h2>

        {!loading && !error && (
          <div className="dashboard-stats waitlist-owner-stats">
            <div className="dashboard-stat-card">
              <span>Total requests</span>
              <strong>{summary.total}</strong>
            </div>

            <div className="dashboard-stat-card">
              <span>Waiting</span>
              <strong>{summary.waiting}</strong>
            </div>

            <div className="dashboard-stat-card">
              <span>Processing</span>
              <strong>{summary.processing}</strong>
            </div>

            <div className="dashboard-stat-card">
              <span>Promoted</span>
              <strong>{summary.promoted}</strong>
            </div>

            <div className="dashboard-stat-card">
              <span>Cancelled</span>
              <strong>{summary.cancelled}</strong>
            </div>

            <div className="dashboard-stat-card">
              <span>Expired</span>
              <strong>{summary.expired}</strong>
            </div>
          </div>
        )}

        <p className="dashboard-muted waitlist-owner-description">
          Customers are automatically promoted when a
          suitable table becomes available.
          Requests are listed in the order they were received.
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading">
            Loading waitlist entries...
          </div>
        ) : !error && filteredEntries.length === 0 ? (
          <p className="dashboard-muted reservation-none">
            No waitlist entries match your filters.
          </p>
        ) : !error ? (
          <>
            <p className="dashboard-muted">
              Showing {filteredEntries.length} of{" "}
              {entries.length} loaded requests
            </p>

            {entries.length === 200 && (
              <p className="dashboard-muted">
                Results are limited to 200 requests.
                Select a date to narrow the results.
              </p>
            )}

            <div className="table-list-wrapper">
              <table className="management-table reservation-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Reservation date</th>
                    <th>Time</th>
                    <th>Party</th>
                    <th>Joined</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEntries.map((entry) => (
                    <tr key={entry._id}>
                      <td>
                        <strong>
                          {entry.userId
                            ? `${entry.userId.firstName} ${entry.userId.lastName}`
                            : "Guest"}
                        </strong>

                        {entry.userId && (
                          <>
                            <div className="reservation-contact">
                              {entry.userId.email}
                            </div>

                            {entry.userId.phone && (
                              <div className="reservation-contact">
                                {entry.userId.phone}
                              </div>
                            )}
                          </>
                        )}
                      </td>

                      <td>{formatDate(entry.date)}</td>

                      <td className="reservation-time-cell">
                        {formatTime(entry.time)}
                      </td>

                      <td>{entry.partySize}</td>

                      <td>
                        {formatTimestamp(entry.createdAt)}
                      </td>

                      <td>
                        <span
                          className={`reservation-status waitlist-status-${entry.status}`}
                        >
                          {waitlistStatusLabels[entry.status]}
                        </span>

                        {entry.status === "promoted" &&
                          entry.promotedAt && (
                            <div className="reservation-contact">
                              {formatTimestamp(entry.promotedAt)}
                            </div>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
