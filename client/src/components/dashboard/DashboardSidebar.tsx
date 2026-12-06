import { NavLink } from "react-router-dom";
import RestaurantSelector from "./RestaurantSelector";

const navigationItems = [
  {
    label: "Overview",
    path: "/dashboard",
    end: true,
  },
  {
    label: "Restaurant Settings",
    path: "/dashboard/settings",
  },
  {
    label: "Table Management",
    path: "/dashboard/tables",
  },
  {
    label: "Reservations",
    path: "/dashboard/reservations",
  },
  {
    label: "Waitlist",
    path: "/dashboard/waitlist",
  },
  {
    label: "Analytics",
    path: "/dashboard/analytics",
  },
];

export default function DashboardSidebar() {
  return (
    <aside className="dashboard-sidebar">
      <h2 className="dashboard-sidebar-title">
        Owner Dashboard
      </h2>

      <RestaurantSelector />

      <nav
        className="dashboard-navigation"
        aria-label="Dashboard navigation"
      >
        {navigationItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              `dashboard-nav-link ${
                isActive ? "active" : ""
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <NavLink
        to="/dashboard/create"
        className="btn btn-primary dashboard-add-restaurant"
      >
        + Add Restaurant
      </NavLink>
    </aside>
  );
}