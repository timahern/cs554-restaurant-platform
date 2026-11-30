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
            <p>Browse restaurants, check availability, and make reservations.</p>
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
          <p>Login or create an account to get started.</p>
        </div>
      )}
    </div>
  );
}