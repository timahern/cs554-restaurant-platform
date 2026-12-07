import { useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import RestaurantForm from "../../components/dashboard/RestaurantForm";
import { restaurantApi } from "../../api/restaurants";
import { useRestaurant } from "../../context/RestaurantContext";
import {
    useUnsavedChanges,
  } from "../../context/UnsavedChangesContext";

import type {
  RestaurantInput,
  UpdateRestaurantInput,
} from "../../types/restaurant";

export default function RestaurantSettingsPage() {
  const {
    selectedRestaurant,
    loading,
    error,
    refreshRestaurants,
  } = useRestaurant();

  const {
    isDirty,
    isSaving,
  } = useUnsavedChanges();

  const [updatingStatus, setUpdatingStatus] =
    useState(false);

  const [feedback, setFeedback] = useState<{
    restaurantId: string;
    type: "success" | "error";
    message: string;
  } | null>(null);

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (error) {
    return (
      <div className="alert alert-error">
        {error}
      </div>
    );
  }

  if (!selectedRestaurant) {
    return (
      <div className="dashboard-page">
        <h1>Restaurant Settings</h1>

        <section className="dashboard-card">
          <p>Please create a restaurant first.</p>

          <Link
            to="/dashboard/create"
            className="btn btn-primary"
          >
            + Add Restaurant
          </Link>
        </section>
      </div>
    );
  }

  const restaurant = selectedRestaurant;

  const initialValues: RestaurantInput = {
    name: restaurant.name,
    description: restaurant.description,
    cuisine: restaurant.cuisine,
    priceRange: restaurant.priceRange,
    address: restaurant.address,
    phone: restaurant.phone,
    email: restaurant.email,
    images: restaurant.images,
    businessHours: restaurant.businessHours,
    reservationDuration: restaurant.reservationDuration,
    timezone: restaurant.timezone,
  };

  const hasOpenDay = restaurant.businessHours.some(
    (day) => !day.isClosed && day.periods.length > 0
  );

  const canActivate =
    restaurant.totalTables > 0 && hasOpenDay;

  const currentFeedback =
    feedback?.restaurantId === restaurant._id
      ? feedback
      : null;

  const handleUpdate = async (
    data: RestaurantInput
  ) => {
    setFeedback(null);

    const payload: UpdateRestaurantInput = {
        ...data,
        email: data.email?.trim() || null,
      };

    await restaurantApi.updateRestaurant(
      restaurant._id,
      payload
    );

    await refreshRestaurants(restaurant._id);

    setFeedback({
      restaurantId: restaurant._id,
      type: "success",
      message: "Restaurant settings saved successfully.",
    });
  };

  const handleActivate = async () => {
    if (
        updatingStatus ||
        restaurant.isActive ||
        !canActivate ||
        isDirty ||
        isSaving
        ) {
        return;
    }

    const confirmed = window.confirm(
      "Activate this restaurant? Customers will be able to view it and make reservations."
    );

    if (!confirmed) return;

    try {
      setUpdatingStatus(true);
      setFeedback(null);

      await restaurantApi.updateRestaurantStatus(
        restaurant._id,
        true
      );

      await refreshRestaurants(restaurant._id);

      setFeedback({
        restaurantId: restaurant._id,
        type: "success",
        message: "Restaurant activated successfully.",
      });
    } catch (err: unknown) {
      let message = "Failed to activate restaurant.";

      if (axios.isAxiosError(err)) {
        message =
          err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.error ||
          message;
      }

      setFeedback({
        restaurantId: restaurant._id,
        type: "error",
        message,
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeactivate = async () => {
    if (
      updatingStatus ||
      !restaurant.isActive ||
      isDirty ||
      isSaving
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Deactivate this restaurant? It will be hidden from customers and no new reservations can be made."
    );

    if (!confirmed) return;

    try {
      setUpdatingStatus(true);
      setFeedback(null);

      await restaurantApi.updateRestaurantStatus(
        restaurant._id,
        false
      );

      await refreshRestaurants(restaurant._id);

      setFeedback({
        restaurantId: restaurant._id,
        type: "success",
        message: "Restaurant deactivated successfully.",
      });
    } catch (err: unknown) {
      let message = "Failed to deactivate restaurant.";

      if (axios.isAxiosError(err)) {
        message =
          err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.error ||
          message;
      }

      setFeedback({
        restaurantId: restaurant._id,
        type: "error",
        message,
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Restaurant Settings</h1>

        <p>
          Manage your restaurant information,
          business hours, and booking settings.
        </p>
      </header>

      {currentFeedback && (
        <div
          className={`alert alert-${currentFeedback.type}`}
          role="alert"
        >
          {currentFeedback.message}

          <button
            type="button"
            className="alert-close"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
          >
            &times;
          </button>
        </div>
      )}

      <section className="dashboard-card">
        <div className="restaurant-status-header">
          <div>
            <h2>Restaurant Status</h2>

            <span
              className={`restaurant-status-label ${
                restaurant.isActive
                  ? "restaurant-status-active"
                  : "restaurant-status-inactive"
              }`}
            >
              {restaurant.isActive
                ? "Active"
                : "Inactive"}
            </span>
          </div>

          {restaurant.isActive ? (
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleDeactivate}
              disabled={
                updatingStatus ||
                isDirty ||
                isSaving
              }
            >
              {updatingStatus
                ? "Deactivating..."
                : "Deactivate Restaurant"}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleActivate}
              disabled={
                updatingStatus ||
                !canActivate ||
                isDirty ||
                isSaving
              }
            >
              {updatingStatus
                ? "Activating..."
                : "Activate Restaurant"}
            </button>
          )}
        </div>

        {restaurant.isActive ? (
          <>
            <p className="dashboard-muted">
              Your restaurant is visible to customers.
            </p>

            <div className="dashboard-notice">
              A restaurant with upcoming reservations
              cannot be deactivated. Changes to business
              hours must keep existing reservations inside
              opening times.
            </div>
          </>
        ) : (
          <>
            <p className="dashboard-muted">
              Your restaurant is currently hidden
              from customers.
            </p>

            <div className="activation-checklist">
              <div>
                <span
                  className={
                    restaurant.totalTables > 0
                      ? "requirement-met"
                      : "requirement-unmet"
                  }
                >
                  {restaurant.totalTables > 0
                    ? "✓"
                    : "✕"}
                </span>

                At least one active table
              </div>

              <div>
                <span
                  className={
                    hasOpenDay
                      ? "requirement-met"
                      : "requirement-unmet"
                  }
                >
                  {hasOpenDay ? "✓" : "✕"}
                </span>

                At least one open business day
              </div>
            </div>

            <p className="dashboard-muted">
            {isDirty
                ? "You have unsaved changes. Save your settings before activating the restaurant."
                : "Save your settings before activating the restaurant."}
            </p>
          </>
        )}
      </section>

      {!updatingStatus && (
        <RestaurantForm
          key={`${restaurant._id}-${restaurant.updatedAt}`}
          mode="edit"
          initialValues={initialValues}
          bookingSettingsLocked={false}
          onSubmit={handleUpdate}
        />
      )}
    </div>
  );
}