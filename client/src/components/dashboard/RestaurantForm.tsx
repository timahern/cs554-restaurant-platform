import {
    useState,
    useEffect,
    useRef,
    FormEvent,
  } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import BusinessHoursEditor from "./BusinessHoursEditor";
import TableConfigurationEditor from "./TableConfigurationEditor";

import {
  validateRestaurant,
  validateTableConfigurations,
} from "../../utils/restaurantValidation";

import {
    useUnsavedChanges,
  } from "../../context/UnsavedChangesContext";

import type {
  RestaurantInput,
  TableConfiguration,
  Address,
} from "../../types/restaurant";

interface RestaurantFormProps {
  mode: "create" | "edit";
  initialValues?: RestaurantInput;
  bookingSettingsLocked?: boolean;
  onSubmit: (
    data: RestaurantInput,
    configurations: TableConfiguration[]
  ) => Promise<void>;
}

const createDefaultValues = (): RestaurantInput => ({
  name: "",
  description: "",
  cuisine: [],
  priceRange: 2,
  address: {
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: "United States",
  },
  phone: "",
  email: "",
  images: [],
  businessHours: Array.from(
    { length: 7 },
    (_, dayOfWeek) => ({
      dayOfWeek,
      isClosed: false,
      periods: [
        { open: "11:00", close: "21:00" },
      ],
    })
  ),
  reservationDuration: 90,
  timezone: "America/New_York",
});

export default function RestaurantForm({
  mode,
  initialValues,
  bookingSettingsLocked = false,
  onSubmit,
}: RestaurantFormProps) {
    const {
        setIsDirty,
        setIsSaving,
        confirmDiscard,
      } = useUnsavedChanges();

  const [values, setValues] =
    useState<RestaurantInput>(
      () => initialValues ?? createDefaultValues()
    );

  const [cuisineText, setCuisineText] = useState(
    initialValues?.cuisine.join(", ") ?? ""
  );

  const [imagesText, setImagesText] = useState(
    initialValues?.images.join("\n") ?? ""
  );

  const [configurations, setConfigurations] =
    useState<TableConfiguration[]>([
      { capacity: 2, quantity: 1 },
    ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    null
  );

  const currentSnapshot = JSON.stringify({
    values: {
      ...values,
      email: values.email ?? "",
    },
    cuisineText,
    imagesText,
    configurations:
      mode === "create" ? configurations : [],
  });
  
  const savedSnapshot = useRef(currentSnapshot);
  
  const isDirty =
    currentSnapshot !== savedSnapshot.current;
  
  useEffect(() => {
    setIsDirty(isDirty);
  }, [isDirty, setIsDirty]);
  
  useEffect(() => {
    return () => {
      setIsDirty(false);
      setIsSaving(false);
    };
  }, [setIsDirty, setIsSaving]);

  const updateField = <
    K extends keyof RestaurantInput,
  >(
    field: K,
    value: RestaurantInput[K]
  ) => {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateAddress = (
    field: keyof Address,
    value: string
  ) => {
    setValues((previous) => ({
      ...previous,
      address: {
        ...previous.address,
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (submitting) return;

    setError(null);

    const data: RestaurantInput = {
      ...values,
      name: values.name.trim(),
      description: values.description.trim(),
      cuisine: cuisineText
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      address: {
        street: values.address.street.trim(),
        city: values.address.city.trim(),
        state: values.address.state.trim(),
        zipCode: values.address.zipCode.trim(),
        country: values.address.country.trim(),
      },
      phone: values.phone.trim(),
      email: values.email?.trim() || undefined,
      images: imagesText
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
      timezone: values.timezone.trim(),
    };

    const validationError = validateRestaurant(data);

    if (validationError) {
      setError(validationError);
      return;
    }

    if (mode === "create") {
      const configurationError =
        validateTableConfigurations(configurations);

      if (configurationError) {
        setError(configurationError);
        return;
      }
    }

    try {
        setSubmitting(true);
        setIsSaving(true);
      
        await onSubmit(data, configurations);
      
        savedSnapshot.current = currentSnapshot;
        setIsDirty(false);
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const response = err.response?.data;

        setError(
          response?.errors?.[0]?.msg ||
            response?.error ||
            response?.message ||
            "Failed to save restaurant."
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to save restaurant."
        );
      }
    } finally {
        setSubmitting(false);
        setIsSaving(false);
      }
  };

  return (
    <form
      className="dashboard-form"
      onSubmit={handleSubmit}
    >
      {/* Basic Information */}

      <section className="dashboard-card">
        <h2 className="form-section-title">
          Basic Information
        </h2>

        <div className="form-group">
          <label htmlFor="restaurant-name">
            Restaurant Name *
          </label>

          <input
            id="restaurant-name"
            value={values.name}
            onChange={(event) =>
              updateField("name", event.target.value)
            }
            maxLength={100}
            required
            disabled={submitting}
          />
        </div>

        <div className="form-group">
          <label htmlFor="restaurant-description">
            Description
          </label>

          <textarea
            id="restaurant-description"
            value={values.description}
            onChange={(event) =>
              updateField(
                "description",
                event.target.value
              )
            }
            maxLength={2000}
            disabled={submitting}
            placeholder="Describe your restaurant..."
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="restaurant-cuisine">
              Cuisine *
            </label>

            <input
              id="restaurant-cuisine"
              value={cuisineText}
              onChange={(event) =>
                setCuisineText(event.target.value)
              }
              placeholder="Italian, Pizza"
              required
              disabled={submitting}
            />

            <span className="dashboard-field-hint">
              Separate cuisine types with commas.
            </span>
          </div>

          <div className="form-group">
            <label htmlFor="restaurant-price">
              Price Range *
            </label>

            <select
              id="restaurant-price"
              value={values.priceRange}
              onChange={(event) =>
                updateField(
                  "priceRange",
                  Number(event.target.value)
                )
              }
              disabled={submitting}
            >
              <option value={1}>
                $ - Inexpensive
              </option>
              <option value={2}>
                $$ - Moderate
              </option>
              <option value={3}>
                $$$ - Expensive
              </option>
              <option value={4}>
                $$$$ - Fine Dining
              </option>
            </select>
          </div>
        </div>
      </section>

      {/* Location & Contact */}

      <section className="dashboard-card">
        <h2 className="form-section-title">
          Location & Contact
        </h2>

        <div className="form-group">
          <label htmlFor="restaurant-street">
            Street Address *
          </label>

          <input
            id="restaurant-street"
            value={values.address.street}
            onChange={(event) =>
              updateAddress(
                "street",
                event.target.value
              )
            }
            required
            disabled={submitting}
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="restaurant-city">
              City *
            </label>

            <input
              id="restaurant-city"
              value={values.address.city}
              onChange={(event) =>
                updateAddress(
                  "city",
                  event.target.value
                )
              }
              required
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="restaurant-state">
              State *
            </label>

            <input
              id="restaurant-state"
              value={values.address.state}
              onChange={(event) =>
                updateAddress(
                  "state",
                  event.target.value
                )
              }
              required
              disabled={submitting}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="restaurant-zip">
              ZIP Code *
            </label>

            <input
              id="restaurant-zip"
              value={values.address.zipCode}
              onChange={(event) =>
                updateAddress(
                  "zipCode",
                  event.target.value
                )
              }
              required
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="restaurant-country">
              Country *
            </label>

            <input
              id="restaurant-country"
              value={values.address.country}
              onChange={(event) =>
                updateAddress(
                  "country",
                  event.target.value
                )
              }
              required
              disabled={submitting}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="restaurant-phone">
              Phone *
            </label>

            <input
              id="restaurant-phone"
              type="tel"
              value={values.phone}
              onChange={(event) =>
                updateField(
                  "phone",
                  event.target.value
                )
              }
              required
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="restaurant-email">
              Email
            </label>

            <input
              id="restaurant-email"
              type="email"
              value={values.email ?? ""}
              onChange={(event) =>
                updateField(
                  "email",
                  event.target.value
                )
              }
              disabled={submitting}
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="restaurant-images">
            Restaurant Image URLs
          </label>

          <textarea
            id="restaurant-images"
            value={imagesText}
            onChange={(event) =>
              setImagesText(event.target.value)
            }
            placeholder="https://example.com/image.jpg"
            disabled={submitting}
          />

          <span className="dashboard-field-hint">
            Enter one image URL per line.
          </span>
        </div>
      </section>

      {/* Business Hours & Booking Settings */}

      <section className="dashboard-card">
        <h2 className="form-section-title">
          Business Hours & Booking Settings
        </h2>

        {bookingSettingsLocked && (
          <div className="dashboard-notice">
            Booking settings cannot currently be
            changed while the restaurant is active.
          </div>
        )}

        <BusinessHoursEditor
          value={values.businessHours}
          onChange={(hours) =>
            updateField("businessHours", hours)
          }
          disabled={
            submitting || bookingSettingsLocked
          }
        />

        <div className="form-row booking-settings-row">
          <div className="form-group">
            <label htmlFor="reservation-duration">
              Reservation Duration
            </label>

            <select
              id="reservation-duration"
              value={values.reservationDuration}
              onChange={(event) =>
                updateField(
                  "reservationDuration",
                  Number(event.target.value)
                )
              }
              disabled={
                submitting || bookingSettingsLocked
              }
            >
              {Array.from(
                { length: 8 },
                (_, index) => (index + 1) * 30
              ).map((duration) => (
                <option
                  key={duration}
                  value={duration}
                >
                  {duration} minutes
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="booking-interval">
              Booking Interval
            </label>

            <input
              id="booking-interval"
              value="30 minutes (fixed)"
              disabled
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="restaurant-timezone">
            Timezone
          </label>

          <input
            id="restaurant-timezone"
            value={values.timezone}
            onChange={(event) =>
              updateField(
                "timezone",
                event.target.value
              )
            }
            placeholder="America/New_York"
            required
            disabled={
              submitting || bookingSettingsLocked
            }
          />

          <span className="dashboard-field-hint">
            Use an IANA timezone, such as
            America/New_York.
          </span>
        </div>
      </section>

      {/* Initial Tables - Create Mode Only */}

      {mode === "create" && (
        <section className="dashboard-card">
          <h2 className="form-section-title">
            Initial Table Configuration
          </h2>

          <p className="dashboard-muted">
            Tables will be automatically assigned
            unique table numbers.
          </p>

          <TableConfigurationEditor
            value={configurations}
            onChange={setConfigurations}
            disabled={submitting}
          />
        </section>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
    
        {isDirty && !submitting && (
        <div className="unsaved-changes-notice">
            <span className="unsaved-changes-dot" />
            You have unsaved changes.
        </div>
        )}
      <div className="dashboard-form-actions">
      <Link
        to="/dashboard"
        className="btn btn-outline"
        onClick={(event) => {
            if (submitting || !confirmDiscard()) {
            event.preventDefault();
            }
        }}
        >
        Cancel
        </Link>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
        >
          {submitting
            ? "Saving..."
            : mode === "create"
              ? "Create Restaurant"
              : "Save Changes"}
        </button>
      </div>
    </form>
  );
}