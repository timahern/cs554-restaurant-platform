import api from "./client";
import type { RestaurantAnalytics } from "../types/reservation";

import type {
  Restaurant,
  RestaurantSearch,
  SearchResults,
  ManagedRestaurant,
  RestaurantTable,
  TableSummary,
  TableConfiguration,
  CreateRestaurantInput,
  UpdateRestaurantInput,
  CreateTableInput,
  UpdateTableInput,
} from "../types/restaurant";

export const restaurantApi = {
  search: async (params: RestaurantSearch) => {
    const response = await api.get<SearchResults>("/restaurants/search", { params });
    return response.data;
  },

  getAnalytics: async (restaurantId: string, params: { from: string; to: string }) => {
    const response = await api.get<RestaurantAnalytics>(`/restaurants/${restaurantId}/analytics`, { params });
    return response.data;
  },

  getMyRestaurants: async (): Promise<
    ManagedRestaurant[]
  > => {
    const response = await api.get(
      "/restaurants/mine"
    );

    return response.data.restaurants;
  },

  getRestaurant: async (
    restaurantId: string
  ): Promise<ManagedRestaurant> => {
    const response = await api.get(
      `/restaurants/${restaurantId}/manage`
    );

    return response.data.restaurant;
  },

  createRestaurant: async (
    data: CreateRestaurantInput
  ): Promise<ManagedRestaurant> => {
    const response = await api.post(
      "/restaurants",
      data
    );

    return response.data.restaurant;
  },

  updateRestaurant: async (
    restaurantId: string,
    data: UpdateRestaurantInput
  ): Promise<Restaurant> => {
    const response = await api.put(
      `/restaurants/${restaurantId}`,
      data
    );

    return response.data.restaurant;
  },

  updateRestaurantStatus: async (
    restaurantId: string,
    isActive: boolean
  ): Promise<Restaurant> => {
    const response = await api.patch(
      `/restaurants/${restaurantId}/status`,
      { isActive }
    );

    return response.data.restaurant;
  },

  getTables: async (
    restaurantId: string
  ): Promise<RestaurantTable[]> => {
    const response = await api.get(
      `/restaurants/${restaurantId}/tables`
    );

    return response.data.tables;
  },

  getTableSummary: async (
    restaurantId: string
  ): Promise<TableSummary> => {
    const response = await api.get(
      `/restaurants/${restaurantId}/tables/summary`
    );

    return response.data.summary;
  },

  createTable: async (
    restaurantId: string,
    data: CreateTableInput
  ): Promise<RestaurantTable> => {
    const response = await api.post(
      `/restaurants/${restaurantId}/tables`,
      data
    );

    return response.data.table;
  },

  bulkCreateTables: async (
    restaurantId: string,
    configurations: TableConfiguration[]
  ): Promise<{
    tables: RestaurantTable[];
    summary: TableSummary;
  }> => {
    const response = await api.post(
      `/restaurants/${restaurantId}/tables/bulk`,
      { configurations }
    );

    return response.data;
  },

  updateTable: async (
    restaurantId: string,
    tableId: string,
    data: UpdateTableInput
  ): Promise<RestaurantTable> => {
    const response = await api.put(
      `/restaurants/${restaurantId}/tables/${tableId}`,
      data
    );

    return response.data.table;
  },

  updateTableStatus: async (
    restaurantId: string,
    tableId: string,
    isActive: boolean
  ): Promise<RestaurantTable> => {
    const response = await api.patch(
      `/restaurants/${restaurantId}/tables/${tableId}/status`,
      { isActive }
    );

    return response.data.table;
  },

  deleteTable: async (
    restaurantId: string,
    tableId: string
  ): Promise<void> => {
    await api.delete(
      `/restaurants/${restaurantId}/tables/${tableId}`
    );
  },
};