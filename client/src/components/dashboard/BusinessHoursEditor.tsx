import type {
    BusinessHour,
    BusinessPeriod,
  } from "../../types/restaurant";
  
  const DAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  
  interface BusinessHoursEditorProps {
    value: BusinessHour[];
    onChange: (hours: BusinessHour[]) => void;
    disabled?: boolean;
  }
  
  export default function BusinessHoursEditor({
    value,
    onChange,
    disabled = false,
  }: BusinessHoursEditorProps) {
    const updateDay = (
      dayOfWeek: number,
      changes: Partial<BusinessHour>
    ) => {
      onChange(
        value.map((day) =>
          day.dayOfWeek === dayOfWeek
            ? { ...day, ...changes }
            : day
        )
      );
    };
  
    const toggleDay = (day: BusinessHour) => {
      updateDay(day.dayOfWeek, {
        isClosed: !day.isClosed,
        periods: day.isClosed
          ? [{ open: "11:00", close: "21:00" }]
          : [],
      });
    };
  
    const updatePeriod = (
      day: BusinessHour,
      index: number,
      field: keyof BusinessPeriod,
      time: string
    ) => {
      updateDay(day.dayOfWeek, {
        periods: day.periods.map((period, i) =>
          i === index
            ? { ...period, [field]: time }
            : period
        ),
      });
    };
  
    const addPeriod = (day: BusinessHour) => {
      updateDay(day.dayOfWeek, {
        periods: [
          ...day.periods,
          { open: "", close: "" },
        ],
      });
    };
  
    const removePeriod = (
      day: BusinessHour,
      index: number
    ) => {
      if (day.periods.length <= 1) return;
  
      updateDay(day.dayOfWeek, {
        periods: day.periods.filter(
          (_, i) => i !== index
        ),
      });
    };
  
    return (
      <div className="business-hours-editor">
        {[...value]
          .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
          .map((day) => (
            <div
              className="business-day"
              key={day.dayOfWeek}
            >
              <div className="business-day-header">
                <strong>
                  {DAY_NAMES[day.dayOfWeek]}
                </strong>
  
                <label className="dashboard-checkbox">
                  <input
                    type="checkbox"
                    checked={!day.isClosed}
                    onChange={() => toggleDay(day)}
                    disabled={disabled}
                  />
                  Open
                </label>
              </div>
  
              {day.isClosed ? (
                <p className="dashboard-muted">
                  Closed
                </p>
              ) : (
                <div className="business-periods">
                  {day.periods.map((period, index) => (
                    <div
                      className="business-period-row"
                      key={index}
                    >
                      <input
                        type="time"
                        aria-label={`${DAY_NAMES[day.dayOfWeek]} opening time ${index + 1}`}
                        value={period.open}
                        onChange={(event) =>
                          updatePeriod(
                            day,
                            index,
                            "open",
                            event.target.value
                          )
                        }
                        required
                        disabled={disabled}
                      />
  
                      <span>to</span>
  
                      <input
                        type="time"
                        aria-label={`${DAY_NAMES[day.dayOfWeek]} closing time ${index + 1}`}
                        value={period.close}
                        onChange={(event) =>
                          updatePeriod(
                            day,
                            index,
                            "close",
                            event.target.value
                          )
                        }
                        required
                        disabled={disabled}
                      />
  
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() =>
                          removePeriod(day, index)
                        }
                        disabled={
                          disabled ||
                          day.periods.length === 1
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
  
                  <button
                    type="button"
                    className="btn btn-outline btn-small"
                    onClick={() => addPeriod(day)}
                    disabled={disabled}
                  >
                    + Add Period
                  </button>
                </div>
              )}
            </div>
          ))}
      </div>
    );
  }