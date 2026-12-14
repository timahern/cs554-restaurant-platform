import { Link, useNavigate, useLocation } from "react-router-dom";

import type { MouseEvent } from "react";

import { useAuth } from "../context/AuthContext";

import { useUnsavedChanges } from "../context/UnsavedChangesContext";
import NotificationBell from "./NotificationBell";
export default function Navbar() {
  const { user, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const { confirmDiscard, isSaving } = useUnsavedChanges();

  const handleNavigation = (
    event: MouseEvent<HTMLAnchorElement>,
    path: string,
  ) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    if (location.pathname === path) {
      return;
    }

    if (!confirmDiscard()) {
      event.preventDefault();
    }
  };

  const handleLogout = async () => {
    if (!confirmDiscard()) return;

    await logout();

    navigate("/login");
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/" onClick={(event) => handleNavigation(event, "/")}>
          Restaurant Platform
        </Link>
      </div>

      <div className="navbar-links">
        {user ? (
          <>
            <Link to="/" onClick={(event) => handleNavigation(event, "/")}>
              Home
            </Link>

            <Link
              to="/restaurants"
              onClick={(event) => handleNavigation(event, "/restaurants")}
            >
              Restaurants
            </Link>
            {user.role === "customer" && (
              <>
                <Link
                  to="/reservations"
                  onClick={(event) => handleNavigation(event, "/reservations")}
                >
                  My Reservations
                </Link>

                <Link
                  to="/waitlist"
                  onClick={(event) => handleNavigation(event, "/waitlist")}
                >
                  My Waitlist
                </Link>
              </>
            )}

            <Link
              to="/profile"
              onClick={(event) => handleNavigation(event, "/profile")}
            >
              Profile
            </Link>

            {user.role === "owner" && (
              <Link
                to="/dashboard"
                onClick={(event) => handleNavigation(event, "/dashboard")}
              >
                Dashboard
              </Link>
            )}

            {user.role === "customer" && (
              <NotificationBell key={user._id} onNavigate={handleNavigation} />
            )}
            <span className="navbar-user">
              {user.firstName} ({user.role})
            </span>

            <button
              onClick={handleLogout}
              className="btn btn-outline"
              disabled={isSaving}
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/restaurants">Restaurants</Link>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}
