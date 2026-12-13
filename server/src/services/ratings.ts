import { Types } from "mongoose";
import Review from "../models/Review";

export interface RatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

export async function getRatingSummaries(ids: string[]) {
  const summaries = new Map<string, RatingSummary>();
  if (!ids.length) return summaries;

  const restaurantIds = ids.map((id) => new Types.ObjectId(id));
  for (const id of restaurantIds) {
    summaries.set(id.toString(), { averageRating: null, reviewCount: 0 });
  }

  const rows = await Review.aggregate<RatingSummary & { _id: Types.ObjectId }>([
    { $match: { restaurantId: { $in: restaurantIds } } },
    { $group: {
      _id: "$restaurantId",
      averageRating: { $avg: "$rating" },
      reviewCount: { $sum: 1 },
    } },
  ]);

  for (const { _id, averageRating, reviewCount } of rows) {
    summaries.set(_id.toString(), { averageRating, reviewCount });
  }
  return summaries;
}
