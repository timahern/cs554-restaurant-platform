import { useNavigate } from "react-router-dom";

import RestaurantForm from "../../components/dashboard/RestaurantForm";

import { restaurantApi } from "../../api/restaurants";
import { useRestaurant } from "../../context/RestaurantContext";

import type {
  RestaurantInput,
  TableConfiguration,
} from "../../types/restaurant";

export default function CreateRestaurantPage() {
  const navigate = useNavigate();

  const { refreshRestaurants } = useRestaurant();

  const handleCreate = async (
    data: RestaurantInput,
    configurations: TableConfiguration[]
  ) => {
    const restaurant =
      await restaurantApi.createRestaurant({
        ...data,
        configurations,
      });

    await refreshRestaurants(restaurant._id);

    navigate("/dashboard");
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Create Restaurant</h1>

        <p>
          Set up your restaurant, business hours,
          and initial table configuration.
        </p>
      </header>

      <div className="dashboard-notice">
        Your restaurant will initially be inactive.
        You can activate it from Restaurant Settings
        when you are ready to accept reservations.
      </div>

      <RestaurantForm
        mode="create"
        onSubmit={handleCreate}
      />
    </div>
  );
}