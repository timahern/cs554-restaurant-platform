import type {
    RestaurantInput,
    BusinessHour,
    TableConfiguration,
  } from "../types/restaurant";
  
  export const validateBusinessHours = (
    hours: BusinessHour[]
  ): string | null => {
    if (
      hours.length !== 7 ||
      new Set(hours.map((day) => day.dayOfWeek))
        .size !== 7
    ) {
      return "Business hours must contain seven unique days.";
    }
  
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  
    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
  
    for (const day of hours) {
      if (
        !Number.isInteger(day.dayOfWeek) ||
        day.dayOfWeek < 0 ||
        day.dayOfWeek > 6
      ) {
        return "Invalid day of week.";
      }
  
      const dayName = dayNames[day.dayOfWeek];
  
      if (day.isClosed) {
        if (day.periods.length > 0) {
          return `${dayName}: Closed days cannot contain business periods.`;
        }
  
        continue;
      }
  
      if (day.periods.length === 0) {
        return `${dayName}: At least one business period is required.`;
      }
  
      const periods = [...day.periods].sort(
        (a, b) => a.open.localeCompare(b.open)
      );
  
      for (let i = 0; i < periods.length; i++) {
        const period = periods[i];
  
        if (
          !timePattern.test(period.open) ||
          !timePattern.test(period.close)
        ) {
          return `${dayName}: Please provide valid opening and closing times.`;
        }
  
        if (period.open >= period.close) {
          return `${dayName}: Opening time must be earlier than closing time.`;
        }
  
        if (
          i > 0 &&
          periods[i - 1].close > period.open
        ) {
          return `${dayName}: Business periods cannot overlap.`;
        }
      }
    }
  
    return null;
  };
  
  export const validateRestaurant = (
    data: RestaurantInput
  ): string | null => {
    if (
      !data.name.trim() ||
      data.name.trim().length > 100
    ) {
      return "Restaurant name must be 1-100 characters.";
    }
  
    if (data.description.trim().length > 2000) {
      return "Description cannot exceed 2000 characters.";
    }
  
    if (
      data.cuisine.length === 0 ||
      data.cuisine.some((item) => !item.trim())
    ) {
      return "At least one valid cuisine type is required.";
    }
  
    if (![1, 2, 3, 4].includes(data.priceRange)) {
      return "Price range must be between 1 and 4.";
    }
  
    const {
      street,
      city,
      state,
      zipCode,
      country,
    } = data.address;
  
    if (
      !street.trim() ||
      !city.trim() ||
      !state.trim() ||
      !zipCode.trim() ||
      !country.trim()
    ) {
      return "Please complete the restaurant address.";
    }
  
    if (
      !data.phone.trim() ||
      !/^[\d\s\-+()]+$/.test(data.phone.trim())
    ) {
      return "Please provide a valid phone number.";
    }
  
    if (
      data.email?.trim() &&
      !/^\S+@\S+\.\S+$/.test(data.email.trim())
    ) {
      return "Please provide a valid email.";
    }
  
    for (const image of data.images) {
      try {
        const url = new URL(image);
  
        if (
          !["http:", "https:"].includes(url.protocol)
        ) {
          return "Images must use HTTP or HTTPS URLs.";
        }
      } catch {
        return "Invalid image URL.";
      }
    }
  
    const hoursError = validateBusinessHours(
      data.businessHours
    );
  
    if (hoursError) return hoursError;
  
    if (
      !Number.isInteger(data.reservationDuration) ||
      data.reservationDuration < 30 ||
      data.reservationDuration > 240 ||
      data.reservationDuration % 30 !== 0
    ) {
      return "Reservation duration must be a multiple of 30 minutes between 30 and 240.";
    }
  
    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: data.timezone,
      });
    } catch {
      return "Invalid timezone.";
    }
  
    return null;
  };
  
  export const validateTableConfigurations = (
    configurations: TableConfiguration[]
  ): string | null => {
    if (
      configurations.length < 1 ||
      configurations.length > 100
    ) {
      return "Please provide 1-100 table configurations.";
    }
  
    for (const config of configurations) {
      if (
        !Number.isInteger(config.capacity) ||
        config.capacity < 1
      ) {
        return "Table capacity must be a positive integer.";
      }
  
      if (
        !Number.isInteger(config.quantity) ||
        config.quantity < 1 ||
        config.quantity > 200
      ) {
        return "Table quantity must be between 1 and 200.";
      }
    }
  
    const totalTables = configurations.reduce(
      (sum, config) => sum + config.quantity,
      0
    );
  
    if (totalTables > 200) {
      return "Cannot create more than 200 tables at once.";
    }
  
    return null;
  };