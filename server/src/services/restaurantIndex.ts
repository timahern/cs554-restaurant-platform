import { isDeepStrictEqual } from "node:util";
import type { IRestaurantDocument } from "../models/Restaurant";

const index = "cs554_restaurants_v1";
const url = (process.env.ELASTICSEARCH_URL || "http://localhost:9200") + "/" + index;
const properties = {
  restaurantId: { type: "keyword" },
  name: { type: "text" },
  description: { type: "text" },
  cuisine: { type: "text" },
  city: { type: "text" },
  state: { type: "text" },
  cityKey: { type: "keyword" },
  cuisineKey: { type: "keyword" },
  priceRange: { type: "integer" },
  isActive: { type: "boolean" },
};

export const normalizeKey = (value: string) => value.trim().toLowerCase();

function indexDocument(restaurant: IRestaurantDocument) {
  const { name, description, cuisine, address, priceRange, isActive } = restaurant;
  return {
    restaurantId: String(restaurant._id),
    name, description, cuisine, city: address.city, state: address.state,
    cityKey: normalizeKey(address.city),
    cuisineKey: cuisine.map(normalizeKey),
    priceRange, isActive,
  };
}

async function request<T>(method: string, path: string, body?: unknown, signal = AbortSignal.timeout(5000)) {
  const response = await fetch(url + path, {
    method, signal,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json() as T & { result?: string; error?: { type: string } };
  if (!response.ok && !(method === "DELETE" && response.status === 404 && data.result === "not_found")) {
    throw new Error(`Elasticsearch ${method} ${path}: ${response.status} ${data.error?.type || ""}`);
  }
  return data;
}

async function indexExists(signal: AbortSignal) {
  const response = await fetch(url, { method: "HEAD", signal });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`Elasticsearch HEAD: ${response.status}`);
  return true;
}

export async function ensureRestaurantIndex() {
  if (!await indexExists(AbortSignal.timeout(5000))) {
    const result = await request<{ acknowledged: boolean }>("PUT", "", {
      settings: { number_of_shards: 1, number_of_replicas: 0 },
      mappings: { dynamic: "strict", _meta: { owner: index }, properties },
    });
    if (!result.acknowledged) throw new Error("Index creation was not acknowledged.");
  }

  await checkMapping();
}

async function checkMapping(signal?: AbortSignal) {
  type Mapping = { dynamic: string; _meta?: { owner: string }; properties: unknown };
  const result = await request<Record<string, { mappings: Mapping }>>("GET", "/_mapping", undefined, signal);
  const mapping = result[index]?.mappings;
  if (mapping?.dynamic !== "strict" || mapping._meta?.owner !== index ||
      !isDeepStrictEqual(mapping.properties, properties)) {
    throw new Error(`Incompatible or unrecognized index: ${index}. Existing data preserved.`);
  }
}

export async function removeDocument(id: string, signal?: AbortSignal) {
  const result = await request<{ _id: string }>("DELETE", `/_doc/${encodeURIComponent(id)}`, undefined, signal);
  if (result._id !== id || !["deleted", "not_found"].includes(result.result ?? "")) {
    throw new Error(`Unexpected delete response for ${id}`);
  }
  return result.result === "deleted";
}

export async function writeRestaurant(restaurant: IRestaurantDocument, signal?: AbortSignal) {
  const id = String(restaurant._id);
  if (!restaurant.isActive) return removeDocument(id, signal);
  const result = await request<{ _id: string }>("PUT", `/_doc/${id}`, indexDocument(restaurant), signal);
  if (result._id !== id || !["created", "updated"].includes(result.result ?? "")) {
    throw new Error(`Unexpected index response for ${id}`);
  }
  return true;
}

export async function syncRestaurant(restaurant: IRestaurantDocument) {
  try {
    const signal = AbortSignal.timeout(1000);
    await checkMapping(signal);
    await writeRestaurant(restaurant, signal);
  } catch (error) {
    console.error(`Search sync failed for ${restaurant._id}. Run npm run reindex:restaurants.`, error);
  }
}

interface ShardResult {
  _shards: { failed: number; successful: number; total: number };
}

export async function refreshRestaurants() {
  const { _shards } = await request<ShardResult>("POST", "/_refresh");
  if (_shards.failed !== 0 || !_shards.successful) throw new Error("Index refresh failed.");
}

interface SearchResult extends ShardResult {
  timed_out: boolean;
  terminated_early?: boolean;
  hits: { hits: { _id: string; sort: [number, string] }[] };
}

export async function findRestaurantIds(query: object, size = 100) {
  const ids = new Set<string>();
  let after: [number, string] | undefined;
  const signal = AbortSignal.timeout(5000);
  while (true) {
    const result = await request<SearchResult>("POST", "/_search", {
      query, size, _source: false,
      sort: [{ _score: "desc" }, { restaurantId: "asc" }],
      search_after: after,
    }, signal);
    const { _shards, hits } = result;
    if (result.timed_out !== false || result.terminated_early || _shards.failed !== 0 ||
        !Number.isInteger(_shards.total) || _shards.total < 1 || _shards.successful !== _shards.total ||
        !Array.isArray(hits.hits) || hits.hits.length > size) {
      throw new Error("Incomplete search results.");
    }
    for (const hit of hits.hits) {
      if (typeof hit._id !== "string" || !Array.isArray(hit.sort) ||
          !Number.isFinite(hit.sort[0]) || typeof hit.sort[1] !== "string") {
        throw new Error("Invalid search hit.");
      }
      if (/^[a-f\d]{24}$/.test(hit._id)) ids.add(hit._id);
    }
    if (hits.hits.length < size) return [...ids];
    const next = hits.hits[size - 1].sort;
    if (after && after[0] === next[0] && after[1] === next[1]) {
      throw new Error("Search cursor did not advance.");
    }
    after = next;
  }
}
