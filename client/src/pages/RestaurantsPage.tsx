import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { reservationApi } from "../api/reservations";
import { restaurantApi } from "../api/restaurants";
import Pagination from "../components/Pagination";
import type { Restaurant, RestaurantSearch, SearchResults } from "../types/restaurant";
import { formatRating, getApiError } from "../utils/reservationFormat";

import "../styles/reservations.css";

export default function RestaurantsPage() {
  const form = useRef<HTMLFormElement>(null);
  const [request, setRequest] = useState<{ params?: RestaurantSearch }>({ params: {} });
  const [result, setResult] = useState<SearchResults | { restaurants: Restaurant[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setResult(null);
    setError("");
    const load = request.params
      ? restaurantApi.search(request.params)
      : reservationApi.getRestaurants().then((restaurants) => ({ restaurants }));
    load.then((data) => {
      if (current) setResult(data);
    }).catch((err) => {
      if (current) setError(getApiError(err, "Failed to load restaurants."));
    });
    return () => { current = false; };
  }, [request]);

  const search = (data: FormData) => {
    const value = (key: string) => String(data.get(key) ?? "").trim() || undefined;
    setRequest({ params: {
      q: value("q"),
      city: value("city"),
      cuisine: value("cuisine"),
      priceRange: Number(value("priceRange")) || undefined,
      minRating: Number(value("minRating")) || undefined,
      sort: value("sort"),
    } });
  };

  return (
    <div className="reservations-page">
      <header className="reservations-page-header">
        <h1>Restaurants</h1>
        <p>Pick a restaurant to see available times and book a table.</p>
      </header>

      <form ref={form} className="reservation-card restaurant-search" onSubmit={(event) => {
        event.preventDefault();
        search(new FormData(event.currentTarget));
      }}>
        <div className="form-group">
          <label htmlFor="q">Keyword</label>
          <input id="q" name="q" type="search" placeholder="Name, dish or location" maxLength={100} />
        </div>
        <div className="form-group">
          <label htmlFor="city">City</label>
          <input id="city" name="city" maxLength={80} />
        </div>
        <div className="form-group">
          <label htmlFor="cuisine">Cuisine</label>
          <input id="cuisine" name="cuisine" maxLength={80} />
        </div>
        <div className="form-group">
          <label htmlFor="priceRange">Price</label>
          <select id="priceRange" name="priceRange">
            <option value="">Any price</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{"$".repeat(n)}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="minRating">Minimum rating</label>
          <input id="minRating" name="minRating" type="number" min="1" max="5" step="0.1" placeholder="Any" />
        </div>
        <div className="form-group">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" name="sort">
            <option value="relevance">Relevance</option>
            <option value="rating">Highest rating</option>
            <option value="priceAsc">Lowest price</option>
          </select>
        </div>
        <div className="booking-actions">
          <button type="submit" className="btn btn-primary">Search</button>
          <button type="reset" className="btn btn-outline" onClick={() => setRequest({ params: {} })}>
            Clear
          </button>
        </div>
      </form>

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
          <div className="booking-actions">
            <button className="btn btn-outline" onClick={() => setRequest({ ...request })}>Retry</button>
            {request.params && (
              <button className="btn btn-outline" onClick={() => {
                form.current?.reset();
                setRequest({});
              }}>Browse all</button>
            )}
          </div>
        </div>
      ) : !result ? <p role="status">Loading restaurants…</p> : (
        <p role="status">
          {"total" in result
            ? result.total ? `${result.total} restaurant${result.total === 1 ? "" : "s"} found` : "No restaurants match your search."
            : "Browsing all active restaurants. Ratings are unavailable here."}
        </p>
      )}

      <div className="restaurant-grid">
        {result?.restaurants.map((restaurant) => (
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
              {"averageRating" in restaurant && <strong>{formatRating(restaurant)}</strong>}
            </div>
          </Link>
        ))}
      </div>
      {result && "total" in result && (
        <Pagination {...result} onChange={(page) => setRequest({ params: { ...request.params, page } })} />
      )}
    </div>
  );
}
