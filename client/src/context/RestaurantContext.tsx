import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
    useRef,
    ReactNode,
  } from "react";
  
  import { restaurantApi } from "../api/restaurants";
  import type { ManagedRestaurant } from "../types/restaurant";
  
  interface RestaurantContextType {
    restaurants: ManagedRestaurant[];
    selectedRestaurantId: string | null;
    selectedRestaurant: ManagedRestaurant | null;
    loading: boolean;
    error: string | null;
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
    const [error, setError] = useState<string | null>(null);
  
    const requestId = useRef(0);
  
    const refreshRestaurants = useCallback(async (
      preferredRestaurantId?: string
    ) => {
      const currentRequest = ++requestId.current;
  
      try {
        setLoading(true);
        setError(null);
  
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
      } catch (err: any) {
        if (currentRequest !== requestId.current) return;
  
        setError(
          err.response?.data?.error ||
            "Failed to load restaurants"
        );
      } finally {
        if (currentRequest === requestId.current) {
          setLoading(false);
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
          (restaurant) => restaurant._id === restaurantId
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
          error,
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