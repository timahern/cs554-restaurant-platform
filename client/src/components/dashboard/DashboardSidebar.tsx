import {
    NavLink,
    useLocation,
  } from "react-router-dom";
  
  import type { MouseEvent } from "react";
  
  import RestaurantSelector from "./RestaurantSelector";
  
  import {
    useUnsavedChanges,
  } from "../../context/UnsavedChangesContext";
  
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
    const location = useLocation();
  
    const { confirmDiscard } =
      useUnsavedChanges();
  
    const handleNavigation = (
      event: MouseEvent<HTMLAnchorElement>,
      path: string
    ) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
  
      if (location.pathname === path) {
        return;
      }
  
      if (!confirmDiscard()) {
        event.preventDefault();
      }
    };
  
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
              onClick={(event) =>
                handleNavigation(event, item.path)
              }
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
          onClick={(event) =>
            handleNavigation(
              event,
              "/dashboard/create"
            )
          }
        >
          + Add Restaurant
        </NavLink>
      </aside>
    );
  }