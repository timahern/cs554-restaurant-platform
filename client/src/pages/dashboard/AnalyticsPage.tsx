import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { restaurantApi } from "../../api/restaurants";
import { useRestaurant } from "../../context/RestaurantContext";
import type { Restaurant } from "../../types/restaurant";
import type { AnalyticsSummary, RestaurantAnalytics } from "../../types/reservation";
import { addDays, formatDate, formatRating, getApiError, todayInZone } from "../../utils/reservationFormat";
import "../../styles/reservations.css";

const columns = [
  ["total", "Reservations"],
  ["expectedCovers", "Expected covers"],
  ["completedCovers", "Completed covers"],
  ["confirmed", "Confirmed"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["no_show", "No-shows"],
  ["cancellationRate", "Cancellation rate"],
  ["noShowRate", "No-show rate"],
] as const;

const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

function display(row: AnalyticsSummary, key: keyof AnalyticsSummary) {
  const value = row[key];
  if (value === null) return "—";
  return key === "cancellationRate" || key === "noShowRate" ? percent.format(value) : value;
}

export default function AnalyticsPage() {
  const { selectedRestaurant, loading } = useRestaurant();
  if (loading) return <div className="loading">Loading restaurants…</div>;
  if (!selectedRestaurant) {
    return (
      <div className="dashboard-card dashboard-empty">
        <h2>No restaurant selected</h2>
        <Link to="/dashboard/create" className="btn btn-primary">+ Create Restaurant</Link>
      </div>
    );
  }
  return <Analytics key={selectedRestaurant._id} restaurant={selectedRestaurant} />;
}

function Analytics({ restaurant }: { restaurant: Restaurant }) {
  const today = todayInZone(restaurant.timezone);
  const [range, setRange] = useState({ from: addDays(today, -6), to: today });
  const [draft, setDraft] = useState(range);
  const [data, setData] = useState<RestaurantAnalytics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setError("");
    setData(null);
    restaurantApi.getAnalytics(restaurant._id, range)
      .then((result) => {
        if (current) setData(result);
      })
      .catch((err) => {
        if (current) setError(getApiError(err, "Could not load analytics."));
      });
    return () => { current = false; };
  }, [restaurant._id, range]);

  const recent = (days: number) => {
    const dates = { from: addDays(today, 1 - days), to: today };
    setDraft(dates);
    setRange(dates);
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Analytics</h1>
        <p>{restaurant.name} · {restaurant.timezone}</p>
      </header>
      <section className="dashboard-card">
        <form className="reservation-toolbar" onSubmit={(event) => {
          event.preventDefault();
          setRange({ ...draft });
        }}>
          <div className="reservation-date-nav">
            {[7, 30].map((days) => (
              <button key={days} type="button" className="btn btn-outline btn-small"
                onClick={() => recent(days)}>Last {days} days</button>
            ))}
          </div>
          <label className="reservation-date-nav">
            From
            <input type="date" required value={draft.from}
              onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
          </label>
          <label className="reservation-date-nav">
            To
            <input type="date" required value={draft.to} min={draft.from}
              max={draft.from ? addDays(draft.from, 89) : undefined}
              onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
          </label>
          <button className="btn btn-primary btn-small" type="submit">Apply</button>
        </form>
        {error ? (
          <div className="alert alert-error" role="alert">
            {error}{" "}
            <button className="btn btn-outline" onClick={() => setRange({ ...range })}>Retry</button>
          </div>
        ) : !data ? <p role="status">Loading analytics…</p> : (
          <>
            <h2 className="reservation-day-title">{formatDate(data.from)} – {formatDate(data.to)}</h2>
            {!data.summary.total && <p className="dashboard-muted">No reservations in this period.</p>}
            <div className="dashboard-stats reservation-stats analytics-stats">
              {columns.map(([key, label]) => (
                <div className="dashboard-stat-card" key={key}>
                  <span>{label}</span>
                  <strong>{display(data.summary, key)}</strong>
                </div>
              ))}
            </div>
            <p className="dashboard-muted">
              Cancellation rate divides cancellations by all reservations. No-show rate divides
              no-shows by completed visits plus no-shows. A dash means the denominator is zero.
            </p>
          </>
        )}
      </section>
      {data && (
        <>
          <section className="dashboard-card">
            <h2>All-time rating</h2>
            <strong>{formatRating(data.ratingAllTime)}</strong>
          </section>
          <section className="dashboard-card">
            <h2 className="reservation-day-title">Daily reservations</h2>
            <div className="table-list-wrapper">
              <table className="management-table analytics-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    {columns.map(([key, label]) => <th key={key}>{label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {data.daily.map((row) => (
                    <tr key={row.date}>
                      <th scope="row">{row.date}</th>
                      {columns.map(([key]) => <td key={key}>{display(row, key)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
