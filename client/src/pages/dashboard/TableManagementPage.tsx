import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import { restaurantApi } from "../../api/restaurants";
import { useRestaurant } from "../../context/RestaurantContext";

import TableFormModal from "../../components/dashboard/TableFormModal";
import BulkTableModal from "../../components/dashboard/BulkTableModal";
import TableList from "../../components/dashboard/TableList";

import type {
  ManagedRestaurant,
  RestaurantTable,
  CreateTableInput,
  TableConfiguration,
} from "../../types/restaurant";

type ModalState =
  | { type: "add" }
  | { type: "edit"; table: RestaurantTable }
  | { type: "bulk" }
  | null;

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.errors?.[0]?.msg ||
      error.response?.data?.error ||
      fallback
    );
  }

  return fallback;
}

export default function TableManagementPage() {
  const { selectedRestaurant } = useRestaurant();

  if (!selectedRestaurant) {
    return (
      <div className="dashboard-page">
        <h1>Table Management</h1>

        <section className="dashboard-card">
          <p>Please create a restaurant first.</p>

          <Link
            to="/dashboard/create"
            className="btn btn-primary"
          >
            + Add Restaurant
          </Link>
        </section>
      </div>
    );
  }

  return (
    <RestaurantTables
      key={selectedRestaurant._id}
      restaurant={selectedRestaurant}
    />
  );
}

function RestaurantTables({
  restaurant,
}: {
  restaurant: ManagedRestaurant;
}) {
  const { refreshRestaurants } = useRestaurant();

  const [tables, setTables] =
    useState<RestaurantTable[]>([]);

  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] =
    useState<string | null>(null);

  const [actionError, setActionError] =
    useState<string | null>(null);

  const [success, setSuccess] =
    useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const [modal, setModal] =
    useState<ModalState>(null);

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [capacityFilter, setCapacityFilter] =
    useState("all");

  const [reloadKey, setReloadKey] = useState(0);

  const restaurantId = restaurant._id;

  // Load tables whenever the restaurant changes.
  useEffect(() => {
    let cancelled = false;

    const loadTables = async () => {
      try {
        setLoading(true);
        setLoadError(null);

        const data =
          await restaurantApi.getTables(restaurantId);

        if (!cancelled) {
          setTables(data);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setLoadError(
            getErrorMessage(
              err,
              "Failed to load tables."
            )
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadTables();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, reloadKey]);

  // Keep the table list and dashboard summary updated.
  const refreshAfterMutation = async (
    message: string
  ) => {
    setSuccess(message);

    try {
      const data =
        await restaurantApi.getTables(restaurantId);

      setTables(data);
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(
        "Changes were saved, but the table list could not be refreshed. Please retry."
      );
    }

    // Refresh the shared dashboard summary.
    await refreshRestaurants();
  };

  // Create or edit a single table.
  const handleSaveTable = async (
    data: CreateTableInput
  ) => {
    if (!modal) return;

    setActionError(null);
    setSuccess(null);

    if (modal.type === "edit") {
      await restaurantApi.updateTable(
        restaurantId,
        modal.table._id,
        restaurant.isActive
          ? { tableNumber: data.tableNumber }
          : data
      );

      await refreshAfterMutation(
        "Table updated successfully."
      );
    } else if (modal.type === "add") {
      await restaurantApi.createTable(
        restaurantId,
        data
      );

      await refreshAfterMutation(
        "Table created successfully."
      );
    }
  };

  // Create multiple tables.
  const handleBulkCreate = async (
    configurations: TableConfiguration[]
  ) => {
    setActionError(null);
    setSuccess(null);

    await restaurantApi.bulkCreateTables(
      restaurantId,
      configurations
    );

    await refreshAfterMutation(
      "Tables created successfully."
    );
  };

  // Activate or deactivate a table.
  const handleToggleStatus = async (
    table: RestaurantTable
  ) => {
    if (
      busy ||
      (restaurant.isActive && table.isActive)
    ) {
      return;
    }

    const nextStatus = !table.isActive;

    const action = nextStatus
      ? "activate"
      : "deactivate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} table ${table.tableNumber}?`
      )
    ) {
      return;
    }

    try {
      setBusy(true);
      setActionError(null);
      setSuccess(null);

      await restaurantApi.updateTableStatus(
        restaurantId,
        table._id,
        nextStatus
      );

      await refreshAfterMutation(
        nextStatus
          ? "Table activated successfully."
          : "Table deactivated successfully."
      );
    } catch (err: unknown) {
      setActionError(
        getErrorMessage(
          err,
          "Failed to update table status."
        )
      );
    } finally {
      setBusy(false);
    }
  };

  // Delete a table.
  const handleDelete = async (
    table: RestaurantTable
  ) => {
    if (busy || restaurant.isActive) return;

    if (
      !window.confirm(
        `Delete table ${table.tableNumber}? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setBusy(true);
      setActionError(null);
      setSuccess(null);

      await restaurantApi.deleteTable(
        restaurantId,
        table._id
      );

      await refreshAfterMutation(
        "Table deleted successfully."
      );
    } catch (err: unknown) {
      setActionError(
        getErrorMessage(
          err,
          "Failed to delete table."
        )
      );
    } finally {
      setBusy(false);
    }
  };

  // Calculate statistics from the current table list.
  const activeTables = tables.filter(
    (table) => table.isActive
  );

  const inactiveTables = tables.filter(
    (table) => !table.isActive
  );

  const totalCapacity = activeTables.reduce(
    (sum, table) => sum + table.capacity,
    0
  );

  const distributionMap = new Map<number, number>();

  for (const table of activeTables) {
    distributionMap.set(
      table.capacity,
      (distributionMap.get(table.capacity) ?? 0) + 1
    );
  }

  const distribution = Array.from(
    distributionMap.entries()
  )
    .map(([capacity, quantity]) => ({
      capacity,
      quantity,
    }))
    .sort((a, b) => a.capacity - b.capacity);

  const maxQuantity = Math.max(
    1,
    ...distribution.map((item) => item.quantity)
  );

  // Available capacity filter options.
  const capacityOptions = Array.from(
    new Set(tables.map((table) => table.capacity))
  ).sort((a, b) => a - b);

  // Search and filter tables.
  const filteredTables = tables.filter((table) => {
    const matchesSearch = table.tableNumber
      .toLowerCase()
      .includes(search.trim().toLowerCase());

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && table.isActive) ||
      (statusFilter === "inactive" && !table.isActive);

    const matchesCapacity =
      capacityFilter === "all" ||
      table.capacity === Number(capacityFilter);

    return (
      matchesSearch &&
      matchesStatus &&
      matchesCapacity
    );
  });

  if (loading) {
    return <div className="loading">Loading tables...</div>;
  }

  if (loadError) {
    return (
      <div className="dashboard-page">
        <h1>Table Management</h1>

        <div className="alert alert-error">
          {loadError}
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() =>
            setReloadKey((previous) => previous + 1)
          }
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <header className="dashboard-page-header">
        <h1>Table Management</h1>

        <p>
          Manage tables and seating capacity for{" "}
          {restaurant.name}.
        </p>
      </header>

      {restaurant.isActive && (
        <div className="dashboard-notice">
          This restaurant is active. Capacity changes,
          table deactivation, and deletion are temporarily
          restricted until reservation conflict checking
          is implemented.
        </div>
      )}

      {success && (
        <div className="alert alert-success" role="status">
          {success}
        </div>
      )}

      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      {/* Summary statistics */}

      <div className="dashboard-stats">
        <div className="dashboard-stat-card">
          <span className="dashboard-muted">
            Active Tables
          </span>

          <strong>{activeTables.length}</strong>
        </div>

        <div className="dashboard-stat-card">
          <span className="dashboard-muted">
            Total Capacity
          </span>

          <strong>{totalCapacity}</strong>
        </div>

        <div className="dashboard-stat-card">
          <span className="dashboard-muted">
            Inactive Tables
          </span>

          <strong>{inactiveTables.length}</strong>
        </div>
      </div>

      {/* Table distribution */}

      <section className="dashboard-card">
        <h2>Table Distribution</h2>

        <div className="table-distribution-list">
          {distribution.length === 0 ? (
            <p className="dashboard-muted">
              No active tables.
            </p>
          ) : (
            distribution.map((item) => (
              <div
                className="table-distribution-row"
                key={item.capacity}
              >
                <span>
                  {item.capacity}-person tables
                </span>

                <div className="table-distribution-track">
                  <div
                    className="table-distribution-fill"
                    style={{
                      width: `${
                        (item.quantity / maxQuantity) * 100
                      }%`,
                    }}
                  />
                </div>

                <strong>{item.quantity}</strong>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Table list and filters */}

      <section className="dashboard-card">
        <div className="table-management-header">
          <h2>All Tables ({tables.length})</h2>

          <div className="table-management-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setModal({ type: "bulk" })}
              disabled={busy || modal !== null}
            >
              + Bulk Add
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setModal({ type: "add" })}
              disabled={busy || modal !== null}
            >
              + Add Table
            </button>
          </div>
        </div>

        <div className="table-filters">
          <input
            type="search"
            aria-label="Search table number"
            placeholder="Search table number..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            aria-label="Filter by capacity"
            value={capacityFilter}
            onChange={(event) =>
              setCapacityFilter(event.target.value)
            }
          >
            <option value="all">All Capacities</option>

            {capacityOptions.map((capacity) => (
              <option key={capacity} value={capacity}>
                {capacity} seats
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-outline btn-small"
            onClick={() => {
              setSearch("");
              setStatusFilter("all");
              setCapacityFilter("all");
            }}
          >
            Clear
          </button>
        </div>

        <p className="dashboard-muted table-result-count">
          Showing {filteredTables.length} of{" "}
          {tables.length} tables
        </p>

        <TableList
          tables={filteredTables}
          restaurantActive={restaurant.isActive}
          busy={busy || modal !== null}
          onEdit={(table) =>
            setModal({ type: "edit", table })
          }
          onToggleStatus={handleToggleStatus}
          onDelete={handleDelete}
        />
      </section>

      {/* Add and edit modal */}

      {(modal?.type === "add" ||
        modal?.type === "edit") && (
        <TableFormModal
          table={
            modal.type === "edit"
              ? modal.table
              : undefined
          }
          capacityLocked={
            modal.type === "edit" &&
            restaurant.isActive
          }
          onClose={() => setModal(null)}
          onSubmit={handleSaveTable}
        />
      )}

      {/* Bulk create modal */}

      {modal?.type === "bulk" && (
        <BulkTableModal
          onClose={() => setModal(null)}
          onSubmit={handleBulkCreate}
        />
      )}
    </div>
  );
}