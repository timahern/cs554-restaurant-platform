import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
    useRef,
  } from "react";
  
  import type { ReactNode } from "react";
  import axios from "axios";
  
  import { restaurantApi } from "../api/restaurants";
  import type { ManagedRestaurant } from "../types/restaurant";
  
  interface RestaurantContextType {
    restaurants: ManagedRestaurant[];
    selectedRestaurantId: string | null;
    selectedRestaurant: ManagedRestaurant | null;
    loading: boolean;
    refreshing: boolean;
    error: string | null;
    refreshError: string | null;
    selectRestaurant: (restaurantId: string) => void;
    refreshRestaurants: (
      preferredRestaurantId?: string
    ) => Promise<void>;
  }
  
  const RestaurantContext = createContext<
    RestaurantContextType | undefined
  >(undefined);
  
  export function RestaurantProvider({
    children,
  }: {
    children: ReactNode;
  }) {
    const [restaurants, setRestaurants] = useState<
      ManagedRestaurant[]
    >([]);
  
    const [selectedRestaurantId, setSelectedRestaurantId] =
      useState<string | null>(null);
  
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
  
    const [error, setError] = useState<string | null>(null);
  
    const [refreshError, setRefreshError] =
      useState<string | null>(null);
  
    const requestId = useRef(0);
    const hasLoaded = useRef(false);
  
    const refreshRestaurants = useCallback(async (
      preferredRestaurantId?: string
    ) => {
      const currentRequest = ++requestId.current;
      const isInitialLoad = !hasLoaded.current;
  
      try {
        if (isInitialLoad) {
          setLoading(true);
          setError(null);
        } else {
          setRefreshing(true);
          setRefreshError(null);
        }
  
        const data = await restaurantApi.getMyRestaurants();
  
        if (currentRequest !== requestId.current) return;
  
        setRestaurants(data);
  
        setSelectedRestaurantId((previousId) => {
          if (
            preferredRestaurantId &&
            data.some(
              (restaurant) =>
                restaurant._id === preferredRestaurantId
            )
          ) {
            return preferredRestaurantId;
          }
  
          if (
            previousId &&
            data.some(
              (restaurant) =>
                restaurant._id === previousId
            )
          ) {
            return previousId;
          }
  
          return data[0]?._id ?? null;
        });
  
        hasLoaded.current = true;
  
        setError(null);
        setRefreshError(null);
      } catch (err: unknown) {
        if (currentRequest !== requestId.current) return;
  
        const message = axios.isAxiosError(err)
          ? err.response?.data?.error ||
            "Failed to load restaurants."
          : "Failed to load restaurants.";
  
        if (isInitialLoad) {
          setError(message);
        } else {
          setRefreshError(message);
        }
      } finally {
        if (currentRequest === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }, []);
  
    useEffect(() => {
      void refreshRestaurants();
  
      return () => {
        requestId.current++;
      };
    }, [refreshRestaurants]);
  
    const selectRestaurant = (restaurantId: string) => {
      if (
        restaurants.some(
          (restaurant) =>
            restaurant._id === restaurantId
        )
      ) {
        setSelectedRestaurantId(restaurantId);
      }
    };
  
    const selectedRestaurant =
      restaurants.find(
        (restaurant) =>
          restaurant._id === selectedRestaurantId
      ) ?? null;
  
    return (
      <RestaurantContext.Provider
        value={{
          restaurants,
          selectedRestaurantId,
          selectedRestaurant,
          loading,
          refreshing,
          error,
          refreshError,
          selectRestaurant,
          refreshRestaurants,
        }}
      >
        {children}
      </RestaurantContext.Provider>
    );
  }
  
  export function useRestaurant(): RestaurantContextType {
    const context = useContext(RestaurantContext);
  
    if (!context) {
      throw new Error(
        "useRestaurant must be used within a RestaurantProvider"
      );
    }
  
    return context;
  }