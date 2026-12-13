import Restaurant, { IRestaurantDocument, IAddress } from "../models/Restaurant";
import { parsePagination } from "../utils/pagination";
import { getRatingSummaries, RatingSummary } from "./ratings";
import { normalizeKey } from "./restaurantIndex";

export function parseSearch(input: Record<string, unknown>) {
  const { q = "", city = "", cuisine = "", priceRange, minRating, sort = "relevance" } = input;
  const pagination = parsePagination(input, 9, 30);
  if (!pagination ||
      typeof q !== "string" || q.trim().length > 100 ||
      typeof city !== "string" || city.trim().length > 80 ||
      typeof cuisine !== "string" || cuisine.trim().length > 80 ||
      (priceRange !== undefined && (typeof priceRange !== "string" || !/^[1-4]$/.test(priceRange))) ||
      (minRating !== undefined && (typeof minRating !== "string" || !/^[1-5](\.\d)?$/.test(minRating) || Number(minRating) > 5)) ||
      (sort !== "relevance" && sort !== "rating" && sort !== "priceAsc")) return null;

  const filter: { term: Record<string, string | number | boolean> }[] = [{ term: { isActive: true } }];
  if (city.trim()) filter.push({ term: { cityKey: normalizeKey(city) } });
  if (cuisine.trim()) filter.push({ term: { cuisineKey: normalizeKey(cuisine) } });
  if (priceRange) filter.push({ term: { priceRange: Number(priceRange) } });
  const must = q.trim()
    ? { multi_match: { query: q.trim(), fields: ["name^3", "cuisine^2", "city^2", "state", "description"] } }
    : { match_all: {} };

  return {
    ...pagination, sort, minRating: minRating ? Number(minRating) : undefined,
    query: { bool: { must, filter } },
  };
}

type Search = NonNullable<ReturnType<typeof parseSearch>>;

export function rankRestaurants<T extends RatingSummary & { priceRange: number }>(
  cards: T[],
  { minRating, sort, offset, page, limit }: Search
) {
  const matches = cards.filter(({ averageRating }) =>
    minRating === undefined || (averageRating !== null && averageRating >= minRating)
  );
  if (sort === "rating") {
    matches.sort((a, b) =>
      (b.averageRating ?? 0) - (a.averageRating ?? 0) || b.reviewCount - a.reviewCount
    );
  } else if (sort === "priceAsc") {
    matches.sort((a, b) => a.priceRange - b.priceRange);
  }
  return { restaurants: matches.slice(offset, offset + limit), total: matches.length, page, limit };
}

type Card = Pick<IRestaurantDocument, "name" | "cuisine" | "priceRange" | "images"> & {
  _id: string;
  address: Pick<IAddress, "city" | "state">;
};

export async function loadCards(ids: string[]): Promise<(Card & RatingSummary)[]> {
  if (!ids.length) return [];
  const restaurants = await Restaurant.find({ _id: { $in: ids }, isActive: true })
    .select("name cuisine priceRange images address.city address.state").lean();
  const byId = new Map(restaurants.map((r) => [String(r._id), r]));
  const ratings = await getRatingSummaries([...byId.keys()]);
  return ids.flatMap((id) => {
    const restaurant = byId.get(id);
    return restaurant ? [{ ...restaurant, _id: id, ...ratings.get(id)! }] : [];
  });
}
