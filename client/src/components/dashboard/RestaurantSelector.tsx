import { useRestaurant } from "../../context/RestaurantContext";

import {
  useUnsavedChanges,
} from "../../context/UnsavedChangesContext";

export default function RestaurantSelector() {
  const {
    restaurants,
    selectedRestaurantId,
    selectRestaurant,
    loading,
    refreshing,
  } = useRestaurant();

  const {
    confirmDiscard,
    isSaving,
  } = useUnsavedChanges();

  const handleChange = (
    restaurantId: string
  ) => {
    if (
      restaurantId === selectedRestaurantId
    ) {
      return;
    }

    if (!confirmDiscard()) return;

    selectRestaurant(restaurantId);
  };

  return (
    <div className="restaurant-selector">
      <label htmlFor="restaurant-select">
        YOUR RESTAURANT
      </label>

      <select
        id="restaurant-select"
        value={selectedRestaurantId ?? ""}
        onChange={(event) =>
          handleChange(event.target.value)
        }
        disabled={
          loading ||
          refreshing ||
          isSaving ||
          restaurants.length === 0
        }
      >
        {restaurants.length === 0 && (
          <option value="">
            {loading
              ? "Loading..."
              : "No restaurants"}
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