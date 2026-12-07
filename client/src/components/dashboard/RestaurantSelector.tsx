import { useRestaurant } from "../../context/RestaurantContext";

export default function RestaurantSelector() {
  const {
    restaurants,
    selectedRestaurantId,
    selectRestaurant,
    loading,
    refreshing,
  } = useRestaurant();

  return (
    <div className="restaurant-selector">
      <label htmlFor="restaurant-select">
        YOUR RESTAURANT
      </label>

      <select
        id="restaurant-select"
        value={selectedRestaurantId ?? ""}
        onChange={(event) =>
          selectRestaurant(event.target.value)
        }
        disabled={
          loading ||
          refreshing ||
          restaurants.length === 0
        }
      >
        {restaurants.length === 0 && (
          <option value="">
            {loading ? "Loading..." : "No restaurants"}
          </option>
        )}

        {restaurants.map((restaurant) => (
          <option
            key={restaurant._id}
            value={restaurant._id}
          >
            {restaurant.name}
          </option>
        ))}
      </select>
    </div>
  );
}