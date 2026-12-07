import { Outlet } from "react-router-dom";

import {
  RestaurantProvider,
  useRestaurant,
} from "../../context/RestaurantContext";

import DashboardSidebar from "./DashboardSidebar";

import "../../styles/dashboard.css";


function DashboardContent() {
  const {
    loading,
    refreshing,
    error,
    refreshError,
    refreshRestaurants,
  } = useRestaurant();

  return (
    <div className="dashboard-layout">
      <DashboardSidebar />

      <section className="dashboard-content">
        {loading ? (
          <div className="loading">
            Loading restaurants...
          </div>
        ) : error ? (
          <div className="dashboard-card">
            <div className="alert alert-error">
              {error}
            </div>

            <button
              type="button"
              className="btn btn-outline"
              onClick={() => void refreshRestaurants()}
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            {refreshing && (
              <div
                className="dashboard-refresh-indicator"
                role="status"
              >
                <span className="dashboard-spinner" />
                Updating restaurant data...
              </div>
            )}

            {refreshError && (
              <div
                className="dashboard-refresh-warning"
                role="alert"
              >
                <div>
                  <strong>
                    Unable to refresh restaurant data.
                  </strong>

                  <p>
                    {refreshError} Some information
                    may be outdated.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => void refreshRestaurants()}
                  disabled={refreshing}
                >
                  Retry
                </button>
              </div>
            )}

            <Outlet />
          </>
        )}
      </section>
    </div>
  );
}

export default function DashboardLayout() {
    return (
      <RestaurantProvider>
        <DashboardContent />
      </RestaurantProvider>
    );
  }