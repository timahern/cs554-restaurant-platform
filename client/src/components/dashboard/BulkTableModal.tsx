import { useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";

import TableConfigurationEditor from "./TableConfigurationEditor";

import { validateTableConfigurations } from "../../utils/restaurantValidation";

import type {
  TableConfiguration,
} from "../../types/restaurant";

interface BulkTableModalProps {
  onClose: () => void;
  onSubmit: (
    configurations: TableConfiguration[]
  ) => Promise<void>;
}

export default function BulkTableModal({
  onClose,
  onSubmit,
}: BulkTableModalProps) {
  const [configurations, setConfigurations] =
    useState<TableConfiguration[]>([
      { capacity: 2, quantity: 1 },
    ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (submitting) return;

    setError(null);

    const validationError =
      validateTableConfigurations(configurations);

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setSubmitting(true);

      await onSubmit(configurations);

      onClose();
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.errors?.[0]?.msg ||
            err.response?.data?.error ||
            "Failed to create tables."
          : "Failed to create tables."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-modal-overlay">
      <section
        className="dashboard-modal dashboard-modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-modal-title"
      >
        <div className="dashboard-modal-header">
          <h2 id="bulk-modal-title">
            Bulk Add Tables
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

        <p className="dashboard-muted">
          Create multiple tables at once.
          Table numbers will be assigned automatically.
        </p>

        <form onSubmit={handleSubmit}>
          <TableConfigurationEditor
            value={configurations}
            onChange={setConfigurations}
            disabled={submitting}
          />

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
                ? "Creating..."
                : "Create Tables"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}