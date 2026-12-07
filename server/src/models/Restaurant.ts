import mongoose, { Schema, Document, Types } from "mongoose";

export interface IAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface IBusinessPeriod {
  open: string;
  close: string;
}

export interface IBusinessHours {
  dayOfWeek: number;
  isClosed: boolean;
  periods: IBusinessPeriod[];
}

export interface IRestaurantDocument extends Document {
  ownerId: Types.ObjectId;
  name: string;
  description: string;
  cuisine: string[];
  priceRange: number;
  address: IAddress;
  phone: string;
  email?: string;
  images: string[];
  businessHours: IBusinessHours[];
  reservationDuration: number;
  slotInterval: number;
  timezone: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const addressSchema = new Schema<IAddress>(
  {
    street: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    zipCode: {
      type: String,
      required: true,
      trim: true,
    },
    country: {
      type: String,
      required: true,
      trim: true,
      default: "United States",
    },
  },
  { _id: false }
);

const businessPeriodSchema = new Schema<IBusinessPeriod>(
  {
    open: {
      type: String,
      required: true,
      match: [
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Opening time must use HH:mm format",
      ],
    },
    close: {
      type: String,
      required: true,
      match: [
        /^([01]\d|2[0-3]):[0-5]\d$/,
        "Closing time must use HH:mm format",
      ],
    },
  },
  { _id: false }
);

const businessHoursSchema = new Schema<IBusinessHours>(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
      validate: {
        validator: Number.isInteger,
        message: "Day of week must be an integer",
      },
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
    periods: {
      type: [businessPeriodSchema],
      default: [],
    },
  },
  { _id: false }
);

const restaurantSchema = new Schema<IRestaurantDocument>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    name: {
      type: String,
      required: [true, "Restaurant name is required"],
      trim: true,
      maxlength: [100, "Restaurant name cannot exceed 100 characters"],
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },
    cuisine: {
      type: [String],
      required: true,
      validate: {
        validator: (value: string[]) =>
          value.length > 0 &&
          value.every((item) => item.trim().length > 0),
        message: "At least one cuisine type is required",
      },
    },
    priceRange: {
      type: Number,
      required: true,
      enum: [1, 2, 3, 4],
    },
    address: {
      type: addressSchema,
      required: true,
    },
    phone: {
      type: String,
      required: [true, "Restaurant phone number is required"],
      trim: true,
      match: [
        /^[\d\s\-+()]+$/,
        "Please provide a valid phone number",
      ],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
    },
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (urls: string[]) =>
          urls.every((url) => {
            try {
              const parsed = new URL(url);
              return ["http:", "https:"].includes(parsed.protocol);
            } catch {
              return false;
            }
          }),
        message: "Images must contain valid HTTP or HTTPS URLs",
      },
    },
    businessHours: {
      type: [businessHoursSchema],
      required: true,
      validate: {
        validator: (hours: IBusinessHours[]) => {
          if (hours.length !== 7) return false;

          const days = new Set(hours.map((day) => day.dayOfWeek));

          if (days.size !== 7) return false;

          return hours.every((day) => {
            if (day.isClosed) {
              return day.periods.length === 0;
            }

            if (day.periods.length === 0) return false;

            const periods = [...day.periods].sort((a, b) =>
              a.open.localeCompare(b.open)
            );

            return periods.every((period, index) => {
              if (period.open >= period.close) return false;

              if (index > 0 && periods[index - 1].close > period.open) {
                return false;
              }

              return true;
            });
          });
        },
        message: "Business hours must contain seven unique days with valid, non-overlapping periods",
      },
    },
    reservationDuration: {
      type: Number,
      default: 90,
      min: 30,
      max: 240,
      validate: {
        validator: (value: number) =>
          Number.isInteger(value) && value % 30 === 0,
        message: "Reservation duration must be a multiple of 30 minutes",
      },
    },
    slotInterval: {
      type: Number,
      default: 30,
      enum: [30],
    },
    timezone: {
      type: String,
      default: "America/New_York",
      validate: {
        validator: (value: string) => {
          try {
            new Intl.DateTimeFormat("en-US", { timeZone: value });
            return true;
          } catch {
            return false;
          }
        },
        message: "Invalid timezone",
      },
    },
    isActive: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

restaurantSchema.index({ ownerId: 1 });
restaurantSchema.index({ isActive: 1, "address.city": 1 });

const Restaurant = mongoose.model<IRestaurantDocument>(
  "Restaurant",
  restaurantSchema
);

export default Restaurant;