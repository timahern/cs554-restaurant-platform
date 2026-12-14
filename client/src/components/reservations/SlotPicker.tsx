import { useEffect, useId, useRef, useState } from "react";

import { reservationApi } from "../../api/reservations";
import type { Availability } from "../../types/reservation";
import {
  addDays,
  formatTime,
  getApiError,
  todayInZone,
  unavailableMessages,
  zoneAbbreviation,
} from "../../utils/reservationFormat";

import "../../styles/waitlist.css";

export interface SlotSelection {
  date: string;
  partySize: number;
  time: string | null;
}

interface SlotPickerProps {
  restaurantId: string;
  timezone: string;
  value: SlotSelection;
  onChange: (value: SlotSelection) => void;
  // When modifying, the guest's own booking should not block its slot
  excludeReservationId?: string;
  disabled?: boolean;
  // Increment to force a refetch (e.g. after a failed booking)
  refreshKey?: number;
  onJoinWaitlist?: (time: string) => void;
}

const BOOKING_WINDOW_DAYS = 60;
const DEFAULT_MAX_PARTY = 12;

export default function SlotPicker({
  restaurantId,
  timezone,
  value,
  onChange,
  excludeReservationId,
  disabled = false,
  refreshKey = 0,
  onJoinWaitlist,
}: SlotPickerProps) {
  const dateId = useId();
  const partyId = useId();

  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [maxParty, setMaxParty] = useState(DEFAULT_MAX_PARTY);

  const requestId = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;

  const today = todayInZone(timezone);
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);

  useEffect(() => {
    if (!value.date) return;

    const current = ++requestId.current;
    setLoading(true);
    setError(null);

    reservationApi
      .getAvailability(
        restaurantId,
        value.date,
        value.partySize,
        excludeReservationId,
      )
      .then((result) => {
        if (current !== requestId.current) return;

        setAvailability(result);
        if (result.maxPartySize > 0) {
          setMaxParty(
            Math.max(result.maxPartySize, valueRef.current.partySize),
          );
        }

        // Drop a selected time that is no longer bookable
        const selected = valueRef.current.time;
        if (
          selected &&
          !result.slots.some((s) => s.time === selected && s.available)
        ) {
          onChange({ ...valueRef.current, time: null });
        }
      })
      .catch((err) => {
        if (current !== requestId.current) return;
        setAvailability(null);
        setError(getApiError(err, "Could not load availability."));
      })
      .finally(() => {
        if (current === requestId.current) setLoading(false);
      });

    return () => {
      requestId.current++;
    };

    // onChange is intentionally excluded; it is usually a new function each render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    restaurantId,
    value.date,
    value.partySize,
    excludeReservationId,
    refreshKey,
  ]);

  const partyOptions = Array.from({ length: maxParty }, (_, i) => i + 1);

  const availabilityMatches =
    availability?.restaurantId === restaurantId &&
    availability?.date === value.date &&
    availability?.partySize === value.partySize;

  const availableSlots = availability?.slots.filter((s) => s.available) ?? [];

  const unavailableSlots =
    availability?.slots.filter((s) => !s.available) ?? [];

  const visibleSlots = onJoinWaitlist
    ? availableSlots
    : (availability?.slots ?? []);

  return (
    <div className="slot-picker">
      <div className="slot-picker-controls">
        <div className="form-group">
          <label htmlFor={dateId}>Date</label>
          <input
            id={dateId}
            type="date"
            value={value.date}
            min={today}
            max={maxDate}
            disabled={disabled}
            onChange={(event) =>
              onChange({ ...value, date: event.target.value, time: null })
            }
          />
        </div>

        <div className="form-group">
          <label htmlFor={partyId}>Party size</label>
          <select
            id={partyId}
            value={value.partySize}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                ...value,
                partySize: Number(event.target.value),
                time: null,
              })
            }
          >
            {partyOptions.map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "guest" : "guests"}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className="slot-picker-results"
        aria-live="polite"
        aria-busy={loading}
      >
        {loading && (
          <p className="slot-picker-message">Checking availability…</p>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        {availability && availabilityMatches && !error && (
          <>
            {availability.reason ? (
              <p className="slot-picker-message">
                {unavailableMessages[availability.reason]}
              </p>
            ) : availability.slots.length === 0 ? (
              <p className="slot-picker-message">
                No more reservation times on this day. Try another date.
              </p>
            ) : (
              <>
                <p className="slot-picker-hint">
                  {availableSlots.length === 0
                    ? onJoinWaitlist
                      ? "Fully booked for this party size."
                      : "Fully booked for this party size. Try another date or time."
                    : `Times shown in ${zoneAbbreviation(availability.timezone)}.`}
                </p>

                {visibleSlots.length > 0 && (
                  <div
                    className={`slot-grid ${loading ? "slot-grid-loading" : ""}`}
                    role="radiogroup"
                    aria-label="Available times"
                  >
                    {visibleSlots.map((slot) => {
                      const selected = value.time === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`slot-button ${selected ? "slot-selected" : ""}`}
                          disabled={disabled || loading || !slot.available}
                          title={slot.available ? undefined : "Fully booked"}
                          onClick={() =>
                            onChange({ ...value, time: slot.time })
                          }
                        >
                          {formatTime(slot.time)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {onJoinWaitlist && unavailableSlots.length > 0 && (
                  <div className="waitlist-slot-section">
                    <h3>Fully booked — Join waitlist</h3>

                    <p className="reservation-muted">
                      A reservation will automatically be created if a suitable
                      table becomes available.
                    </p>

                    <div className="slot-grid">
                      {unavailableSlots.map((slot) => (
                        <button
                          key={slot.time}
                          type="button"
                          className="waitlist-slot-button"
                          disabled={disabled || loading}
                          onClick={() => onJoinWaitlist(slot.time)}
                        >
                          <span>{formatTime(slot.time)}</span>
                          <small>Join waitlist</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
