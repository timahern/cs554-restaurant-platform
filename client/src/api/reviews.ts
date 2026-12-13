import api from "./client";
import type { ReviewInput, ReviewPage } from "../types/review";

export const reviewApi = {
  list: async (restaurantId: string, page: number) => {
    const response = await api.get<ReviewPage>(`/restaurants/${restaurantId}/reviews`, {
      params: { page },
    });
    return response.data;
  },

  save: (restaurantId: string, data: ReviewInput, reviewId?: string) => {
    const path = `/restaurants/${restaurantId}/reviews`;
    return reviewId ? api.put(`${path}/${reviewId}`, data) : api.post(path, data);
  },

  remove: (restaurantId: string, reviewId: string) =>
    api.delete(`/restaurants/${restaurantId}/reviews/${reviewId}`),
};
