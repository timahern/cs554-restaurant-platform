import type {
    RestaurantTable,
  } from "../../types/restaurant";
  
  interface TableListProps {
    tables: RestaurantTable[];
    restaurantActive: boolean;
    busy: boolean;
    onEdit: (table: RestaurantTable) => void;
    onToggleStatus: (table: RestaurantTable) => void;
    onDelete: (table: RestaurantTable) => void;
  }
  
  export default function TableList({
    tables,
    restaurantActive,
    busy,
    onEdit,
    onToggleStatus,
    onDelete,
  }: TableListProps) {
    if (tables.length === 0) {
      return (
        <div className="dashboard-empty">
          <h3>No tables found</h3>
          <p className="dashboard-muted">
            Add a table or change your search filters.
          </p>
        </div>
      );
    }
  
    return (
      <div className="table-list-wrapper">
        <table className="management-table">
          <thead>
            <tr>
              <th>Table Number</th>
              <th>Capacity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
  
          <tbody>
            {tables.map((table) => (
              <tr key={table._id}>
                <td>
                  <strong>{table.tableNumber}</strong>
                </td>
  
                <td>
                  {table.capacity} seats
                </td>
  
                <td>
                  <span
                    className={`restaurant-status-label ${
                      table.isActive
                        ? "restaurant-status-active"
                        : "restaurant-status-inactive"
                    }`}
                  >
                    {table.isActive
                      ? "Active"
                      : "Inactive"}
                  </span>
                </td>
  
                <td>
                  <div className="table-row-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => onEdit(table)}
                      disabled={busy}
                    >
                      Edit
                    </button>
  
                    <button
                      type="button"
                      className="btn btn-outline btn-small"
                      onClick={() => onToggleStatus(table)}
                      disabled={
                        busy ||
                        (restaurantActive && table.isActive)
                      }
                      title={
                        restaurantActive && table.isActive
                          ? "Requires reservation conflict checking"
                          : undefined
                      }
                    >
                      {table.isActive
                        ? "Deactivate"
                        : "Activate"}
                    </button>
  
                    <button
                      type="button"
                      className="btn btn-outline btn-small table-delete-button"
                      onClick={() => onDelete(table)}
                      disabled={busy || restaurantActive}
                      title={
                        restaurantActive
                          ? "Requires reservation conflict checking"
                          : undefined
                      }
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }