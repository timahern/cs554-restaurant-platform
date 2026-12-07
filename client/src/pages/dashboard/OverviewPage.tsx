import { Link } from "react-router-dom";
import { useRestaurant } from "../../context/RestaurantContext";

export default function OverviewPage() {
  const { selectedRestaurant } = useRestaurant();

  if (!selectedRestaurant) {
    return (
      <div className="dashboard-card dashboard-empty">
        <h2>Welcome to your dashboard</h2>

        <p>
          Create your first restaurant to start
          managing tables and reservations.
        </p>

        <Link
          to="/dashboard/create"
          className="btn btn-primary"
        >
          + Create Restaurant
        </Link>
      </div>
    );
  }

  const restaurant = selectedRestaurant;

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Dashboard Overview</h1>

        <p>
          Manage your restaurant and monitor its activity.
        </p>
      </header>

      <div className="dashboard-stats">
        <div className="dashboard-stat-card">
          <span>Restaurant Status</span>

          <strong
            className={
              restaurant.isActive
                ? "status-active"
                : "status-inactive"
            }
          >
            {restaurant.isActive ? "Active" : "Inactive"}
          </strong>
        </div>

        <div className="dashboard-stat-card">
          <span>Active Tables</span>
          <strong>{restaurant.totalTables}</strong>
        </div>

        <div className="dashboard-stat-card">
          <span>Seating Capacity</span>
          <strong>{restaurant.totalCapacity}</strong>
        </div>
      </div>

      <section className="dashboard-card">
        <div className="dashboard-card-header">
          <h2>Restaurant Information</h2>

          <Link
            to="/dashboard/settings"
            className="btn btn-outline"
          >
            Edit Details
          </Link>
        </div>

        <h3>{restaurant.name}</h3>

        <p className="dashboard-muted">
          {restaurant.cuisine.join(" · ")}
          {" · "}
          {"$".repeat(restaurant.priceRange)}
        </p>

        <p>
          {restaurant.address.street},{" "}
          {restaurant.address.city},{" "}
          {restaurant.address.state}{" "}
          {restaurant.address.zipCode}
        </p>

        <p>{restaurant.description}</p>

        <div className="dashboard-info-grid">
          <div>
            <span>Phone</span>
            <p>{restaurant.phone || "Not provided"}</p>
          </div>

          <div>
            <span>Email</span>
            <p>{restaurant.email || "Not provided"}</p>
          </div>

          <div>
            <span>Reservation Duration</span>
            <p>{restaurant.reservationDuration} minutes</p>
          </div>

          <div>
            <span>Booking Interval</span>
            <p>{restaurant.slotInterval} minutes</p>
          </div>

          <div>
            <span>Timezone</span>
            <p>{restaurant.timezone}</p>
          </div>
        </div>
      </section>

      <section className="dashboard-card">
        <div className="dashboard-card-header">
          <h2>Table Distribution</h2>

          <Link
            to="/dashboard/tables"
            className="btn btn-outline"
          >
            Manage Tables
          </Link>
        </div>

        {restaurant.configurations.length === 0 ? (
          <p className="dashboard-muted">
            No active tables available.
          </p>
        ) : (
          <div className="table-distribution">
            {restaurant.configurations.map((config) => (
              <div
                className="distribution-row"
                key={config.capacity}
              >
                <span>
                  {config.capacity}-person tables
                </span>

                <div className="distribution-track">
                  <div
                    className="distribution-bar"
                    style={{
                      width: `${
                        (config.quantity /
                          Math.max(
                            ...restaurant.configurations.map(
                              (item) => item.quantity
                            )
                          )) *
                        100
                      }%`,
                    }}
                  />
                </div>

                <strong>{config.quantity}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}