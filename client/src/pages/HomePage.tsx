import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="home-page">
      <h1>Restaurant Reservation Platform</h1>
      {user ? (
        <div>
          <p>
            Welcome back, {user.firstName}! You are logged in as a{" "}
            <strong>{user.role === "owner" ? "Restaurant Owner" : "Customer"}</strong>.
          </p>
          {user.role === "customer" && (
            <p>
              <Link to="/restaurants">Browse restaurants</Link>, check availability, and{" "}
              <Link to="/reservations">manage your reservations</Link>.
            </p>
          )}
          {user.role === "owner" && (
            <p>
              Manage your restaurants, tables, and reservations from your dashboard.
            </p>
          )}
        </div>
      ) : (
        <div>
          <p>
            Discover great restaurants, check table availability, and book your
            next dining experience.
          </p>
          <p>
            <Link to="/restaurants">Browse restaurants</Link>, or log in to book a table.
          </p>
        </div>
      )}
    </div>
  );
}