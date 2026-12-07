import type {
    TableConfiguration,
  } from "../../types/restaurant";
  
  interface TableConfigurationEditorProps {
    value: TableConfiguration[];
    onChange: (
      configurations: TableConfiguration[]
    ) => void;
    disabled?: boolean;
  }
  
  export default function TableConfigurationEditor({
    value,
    onChange,
    disabled = false,
  }: TableConfigurationEditorProps) {
    const totalTables = value.reduce(
      (sum, config) => sum + config.quantity,
      0
    );
  
    const totalCapacity = value.reduce(
      (sum, config) =>
        sum + config.capacity * config.quantity,
      0
    );
  
    const updateConfiguration = (
      index: number,
      field: keyof TableConfiguration,
      newValue: number
    ) => {
      onChange(
        value.map((config, i) =>
          i === index
            ? { ...config, [field]: newValue }
            : config
        )
      );
    };
  
    const addConfiguration = () => {
      onChange([
        ...value,
        { capacity: 2, quantity: 1 },
      ]);
    };
  
    const removeConfiguration = (index: number) => {
      if (value.length <= 1) return;
  
      onChange(
        value.filter((_, i) => i !== index)
      );
    };
  
    return (
      <div className="table-configuration-editor">
        {value.map((config, index) => (
          <div
            className="table-configuration-row"
            key={index}
          >
            <div className="form-group">
              <label htmlFor={`capacity-${index}`}>
                Table Capacity
              </label>
  
              <input
                id={`capacity-${index}`}
                type="number"
                min={1}
                step={1}
                value={config.capacity || ""}
                onChange={(event) =>
                  updateConfiguration(
                    index,
                    "capacity",
                    Number(event.target.value)
                  )
                }
                required
                disabled={disabled}
              />
            </div>
  
            <div className="form-group">
              <label htmlFor={`quantity-${index}`}>
                Quantity
              </label>
  
              <input
                id={`quantity-${index}`}
                type="number"
                min={1}
                max={200}
                step={1}
                value={config.quantity || ""}
                onChange={(event) =>
                  updateConfiguration(
                    index,
                    "quantity",
                    Number(event.target.value)
                  )
                }
                required
                disabled={disabled}
              />
            </div>
  
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() =>
                removeConfiguration(index)
              }
              disabled={
                disabled || value.length === 1
              }
            >
              Remove
            </button>
          </div>
        ))}
  
        <button
          type="button"
          className="btn btn-outline"
          onClick={addConfiguration}
          disabled={
            disabled || value.length >= 100
          }
        >
          + Add Table Configuration
        </button>
  
        <div className="configuration-summary">
          <div>
            <span>Total Tables</span>
            <strong>{totalTables}</strong>
          </div>
  
          <div>
            <span>Total Seating Capacity</span>
            <strong>{totalCapacity}</strong>
          </div>
        </div>
  
        {totalTables > 200 && (
          <div className="alert alert-error">
            Cannot create more than 200 tables at once.
          </div>
        )}
      </div>
    );
  }