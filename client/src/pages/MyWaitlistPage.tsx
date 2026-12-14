
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { waitlistApi } from "../api/waitlist";
import { waitlistStatusLabels } from "../types/waitlist";
import type { MyWaitlistEntry } from "../types/waitlist";

import {
  formatDate,
  formatTime,
  getApiError,
} from "../utils/reservationFormat";

import "../styles/reservations.css";
import "../styles/waitlist.css";

export default function MyWaitlistPage() {
  const [entries, setEntries] = useState<MyWaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setEntries(await waitlistApi.getMine());
    } catch (err) {
      setError(
        getApiError(err, "Failed to load waitlist entries.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = async (entry: MyWaitlistEntry) => {
    const restaurantName =
      entry.restaurantId?.name ?? "this restaurant";

    if (
      !window.confirm(
        `Leave the waitlist for ${restaurantName}?`
      )
    ) {
      return;
    }

    setCancellingId(entry._id);
    setError(null);
    setNotice(null);

    try {
      await waitlistApi.cancel(entry._id);
      setNotice("You have left the waitlist.");
      await load();
    } catch (err) {
      setError(
        getApiError(err, "Could not cancel the waitlist entry.")
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="reservations-page">
      <header className="reservations-page-header">
        <h1>My Waitlist</h1>

        <div className="waitlist-header-actions">
          <button
            type="button"
            className="btn btn-outline"
            disabled={loading || cancellingId !== null}
            onClick={() => void load()}
          >
            Refresh
          </button>

          <Link to="/restaurants" className="btn btn-primary">
            Find a restaurant
          </Link>
        </div>

        <p>Manage your waitlist requests and track their status.</p>
      </header>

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
        <div className="loading">Loading...</div>
      ) : entries.length === 0 ? (
        !error && (
          <div className="reservation-card reservation-empty">
            <p>You have no waitlist entries yet.</p>
            <Link to="/restaurants">
              Find a restaurant
            </Link>
          </div>
        )
      ) : (
        <ul className="reservation-list">
          {entries.map((entry) => (
            <li
              key={entry._id}
              className="reservation-card reservation-item"
            >
              <div className="reservation-item-when">
                <span className="reservation-item-date">
                  {formatDate(entry.date)}
                </span>

                <span className="reservation-item-time">
                  {formatTime(entry.time)}
                </span>
              </div>

              <div className="reservation-item-body">
                <h2>
                  {entry.restaurantId ? (
                    <Link
                      to={`/restaurants/${entry.restaurantId._id}`}
                    >
                      {entry.restaurantId.name}
                    </Link>
                  ) : (
                    "Restaurant"
                  )}
                </h2>

                <p className="reservation-muted">
                  Party of {entry.partySize}
                  {entry.restaurantId?.address?.city && (
                    <> · {entry.restaurantId.address.city}</>
                  )}
                </p>

                {entry.status === "waiting" && (
                  <p className="waitlist-status-message">
                    We will automatically reserve a table
                    if one becomes available.
                  </p>
                )}

                {entry.status === "processing" && (
                  <p className="waitlist-status-message">
                    Your request is being processed.
                  </p>
                )}

                {entry.status === "promoted" && (
                  <p className="waitlist-promoted-message">
                    Your reservation was automatically created.
                  </p>
                )}

                {entry.status === "expired" && (
                  <p className="waitlist-status-message">
                    This waitlist request has expired.
                  </p>
                )}
              </div>

              <div className="reservation-item-side">
                <span
                  className={`reservation-status waitlist-status-${entry.status}`}
                >
                  {waitlistStatusLabels[entry.status]}
                </span>

                {entry.status === "waiting" && (
                  <button
                    type="button"
                    className="btn btn-outline btn-small btn-danger-outline"
                    disabled={cancellingId !== null}
                    onClick={() => handleCancel(entry)}
                  >
                    {cancellingId === entry._id
                      ? "Cancelling..."
                      : "Leave waitlist"}
                  </button>
                )}

                {entry.status === "promoted" && (
                  <Link
                    to="/reservations"
                    className="btn btn-outline btn-small"
                  >
                    View reservations
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
