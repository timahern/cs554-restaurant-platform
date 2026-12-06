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
    error,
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
              className="btn btn-outline"
              onClick={() => void refreshRestaurants()}
            >
              Try Again
            </button>
          </div>
        ) : (
          <Outlet />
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