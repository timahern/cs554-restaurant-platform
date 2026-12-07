export interface Address {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  }
  
  export interface BusinessPeriod {
    open: string;
    close: string;
  }
  
  export interface BusinessHour {
    dayOfWeek: number;
    isClosed: boolean;
    periods: BusinessPeriod[];
  }
  
  export interface TableConfiguration {
    capacity: number;
    quantity: number;
  }
  
  export interface TableSummary {
    totalTables: number;
    totalCapacity: number;
    configurations: TableConfiguration[];
  }
  
  export interface Restaurant {
    _id: string;
    ownerId?: string;
    name: string;
    description: string;
    cuisine: string[];
    priceRange: number;
    address: Address;
    phone: string;
    email?: string;
    images: string[];
    businessHours: BusinessHour[];
    reservationDuration: number;
    slotInterval: number;
    timezone: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }
  
  export interface ManagedRestaurant
    extends Restaurant, TableSummary {}
  
  export interface RestaurantInput {
    name: string;
    description: string;
    cuisine: string[];
    priceRange: number;
    address: Address;
    phone: string;
    email?: string;
    images: string[];
    businessHours: BusinessHour[];
    reservationDuration: number;
    timezone: string;
  }
  
  export interface CreateRestaurantInput
    extends RestaurantInput {
    configurations: TableConfiguration[];
  }
  
  export type UpdateRestaurantInput =
  Partial<Omit<RestaurantInput, "email">> & {
    email?: string | null;
  };
  
  export interface RestaurantTable {
    _id: string;
    restaurantId: string;
    tableNumber: string;
    capacity: number;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }
  
  export interface CreateTableInput {
    tableNumber: string;
    capacity: number;
  }
  
  export type UpdateTableInput =
    Partial<CreateTableInput>;