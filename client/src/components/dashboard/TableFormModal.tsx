import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import type {
  RestaurantTable,
  CreateTableInput,
} from "../../types/restaurant";

interface TableFormModalProps {
  table?: RestaurantTable;
  capacityLocked?: boolean;
  onClose: () => void;
  onSubmit: (data: CreateTableInput) => Promise<void>;
}

export default function TableFormModal({
  table,
  capacityLocked = false,
  onClose,
  onSubmit,
}: TableFormModalProps) {
  const [tableNumber, setTableNumber] = useState(
    table?.tableNumber ?? ""
  );

  const [capacity, setCapacity] = useState(
    table?.capacity ?? 2
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (submitting) return;

    setError(null);

    const normalizedNumber =
      tableNumber.trim().toUpperCase();

    if (
      !normalizedNumber ||
      normalizedNumber.length > 20
    ) {
      setError("Table number must be 1-20 characters.");
      return;
    }

    if (
      !Number.isInteger(capacity) ||
      capacity < 1
    ) {
      setError("Capacity must be a positive integer.");
      return;
    }

    try {
      setSubmitting(true);

      await onSubmit({
        tableNumber: normalizedNumber,
        capacity,
      });

      onClose();
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.errors?.[0]?.msg ||
            err.response?.data?.error ||
            "Failed to save table."
          : "Failed to save table."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-modal-overlay">
      <section
        className="dashboard-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-modal-title"
      >
        <div className="dashboard-modal-header">
          <h2 id="table-modal-title">
            {table ? "Edit Table" : "Add Table"}
          </h2>

          <button
            type="button"
            className="dashboard-modal-close"
            aria-label="Close dialog"
            onClick={onClose}
            disabled={submitting}
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="table-number">
              Table Number *
            </label>

            <input
              id="table-number"
              value={tableNumber}
              onChange={(event) =>
                setTableNumber(event.target.value)
              }
              placeholder="T001 or VIP01"
              maxLength={20}
              required
              autoFocus
              disabled={submitting}
            />

            <span className="dashboard-field-hint">
              Must be unique within this restaurant.
            </span>
          </div>

          <div className="form-group">
            <label htmlFor="table-capacity">
              Seating Capacity *
            </label>

            <input
              id="table-capacity"
              type="number"
              min={1}
              step={1}
              value={capacity || ""}
              onChange={(event) =>
                setCapacity(Number(event.target.value))
              }
              required
              disabled={submitting || capacityLocked}
            />

            {capacityLocked && (
              <span className="dashboard-field-hint">
                Capacity changes are temporarily
                unavailable for active restaurants.
              </span>
            )}
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="dashboard-form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? "Saving..."
                : table
                  ? "Save Changes"
                  : "Add Table"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}