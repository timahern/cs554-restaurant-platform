import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { reservationApi } from "../api/reservations";
import type { Restaurant } from "../types/restaurant";
import { getApiError } from "../utils/reservationFormat";

import "../styles/reservations.css";

// Simple listing of active restaurants so customers can reach the booking
// page. Part 5 (search) can replace or extend this.
export default function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    reservationApi
      .getRestaurants()
      .then(setRestaurants)
      .catch((err) => setError(getApiError(err, "Failed to load restaurants.")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Loading restaurants…</div>;

  return (
    <div className="reservations-page">
      <header className="reservations-page-header">
        <h1>Restaurants</h1>
        <p>Pick a restaurant to see available times and book a table.</p>
      </header>

      {error && <div className="alert alert-error">{error}</div>}

      {!error && restaurants.length === 0 && (
        <div className="reservation-card reservation-empty">
          <p>No restaurants are taking reservations yet.</p>
        </div>
      )}

      <div className="restaurant-grid">
        {restaurants.map((restaurant) => (
          <Link
            key={restaurant._id}
            to={`/restaurants/${restaurant._id}`}
            className="restaurant-tile"
          >
            {restaurant.images[0] ? (
              <img src={restaurant.images[0]} alt="" className="restaurant-tile-image" />
            ) : (
              <div className="restaurant-tile-image restaurant-tile-placeholder" aria-hidden="true">
                {restaurant.name.charAt(0)}
              </div>
            )}
            <div className="restaurant-tile-body">
              <h2>{restaurant.name}</h2>
              <p className="reservation-muted">
                {restaurant.cuisine.join(" · ")} · {"$".repeat(restaurant.priceRange)}
              </p>
              <p className="reservation-muted">
                {restaurant.address.city}, {restaurant.address.state}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
