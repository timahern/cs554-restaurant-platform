import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeRange, validRange } from "../services/analytics";
import { getRatingSummaries } from "../services/ratings";
import { parseSearch, rankRestaurants } from "../services/restaurantSearch";
import { parsePagination } from "../utils/pagination";
import { zonedTimeToUtc } from "../utils/time";

describe("restaurant search", () => {
  it("rejects malformed filters, repeated values and unsafe offsets", () => {
    for (const input of [
      { q: ["a"] }, { city: { value: "x" } }, { cuisine: ["a", "b"] },
      { q: "x".repeat(101) }, { city: "x".repeat(81) }, { cuisine: "x".repeat(81) },
      { priceRange: "0" }, { priceRange: "1.0" }, { minRating: "5.1" },
      { minRating: "4.50" }, { minRating: "1e0" }, { sort: "price" },
      { page: "0" }, { page: "1e3" }, { limit: "31" }, { limit: ["2"] },
      { page: String(Number.MAX_SAFE_INTEGER), limit: "30" },
    ]) assert.equal(parseSearch(input), null, JSON.stringify(input));
    assert.deepEqual(parsePagination({}, 5, 20), { page: 1, limit: 5, offset: 0 });
    assert.equal(parsePagination({ limit: "21" }, 5, 20), null);
  });

  it("builds an active-only query and normalizes exact filters", () => {
    const search = parseSearch({ q: " ", city: " NEW York ", cuisine: " Dim Sum ", priceRange: "2" });
    assert.deepEqual(search?.query.bool, {
      must: { match_all: {} },
      filter: [
        { term: { isActive: true } }, { term: { cityKey: "new york" } },
        { term: { cuisineKey: "dim sum" } }, { term: { priceRange: 2 } },
      ],
    });
    assert.equal(parseSearch({ q: " sushi " })?.query.bool.must.multi_match?.query, "sushi");
  });

  const cards = [
    { id: "a", averageRating: null, reviewCount: 0, priceRange: 1 },
    { id: "b", averageRating: 4.46, reviewCount: 50, priceRange: 3 },
    { id: "c", averageRating: 4.5, reviewCount: 2, priceRange: 2 },
    { id: "d", averageRating: 4.5, reviewCount: 4, priceRange: 2 },
    { id: "e", averageRating: 4.5, reviewCount: 4, priceRange: 1 },
  ];

  it("filters unrounded ratings before pagination and excludes unrated stores", async () => {
    assert.equal((await getRatingSummaries([])).size, 0);
    const search = parseSearch({ minRating: "4.5", limit: "1" });
    assert.ok(search);
    assert.deepEqual(rankRestaurants(cards, search), {
      restaurants: [cards[2]], total: 3, page: 1, limit: 1,
    });
  });

  it("preserves relevance order for ties and places unrated results last by rating", () => {
    const order = (sort: string) =>
      rankRestaurants(cards, parseSearch({ sort })!).restaurants.map((r) => r.id).join("");
    assert.equal(order("rating"), "decba");
    assert.equal(order("priceAsc"), "aecdb");
    assert.equal(order("relevance"), "abcde");
  });
});

describe("restaurant analytics", () => {
  it("accepts 1 to 90 local dates across months, leap days and DST", () => {
    assert.ok(validRange("2024-02-29", "2024-02-29"));
    assert.ok(validRange("2026-01-01", "2026-03-31"));
    assert.ok(!validRange("2026-01-01", "2026-04-01"));
    assert.ok(!validRange("2026-02-29", "2026-03-01"));
    assert.ok(!validRange("2026-04-01", "2026-03-31"));
    assert.ok(!validRange("2026-04-01", ""));
    const { daily } = summarizeRange("2024-02-28", "2024-03-11", []);
    assert.equal(daily.length, 13);
    assert.equal(daily[1].date, "2024-02-29");
    assert.equal(daily[11].date, "2024-03-10");
  });

  it("uses the dining date, fills gaps and computes rates from interval counts", () => {
    const date = "2026-12-11";
    const next = "2026-12-12";
    assert.equal(zonedTimeToUtc(date, "19:30", "America/New_York")?.toISOString(),
      "2026-12-12T00:30:00.000Z");
    const { summary, daily } = summarizeRange("2026-12-10", next, [
      { date, status: "completed", partySize: 2 },
      { date, status: "completed", partySize: 4 },
      { date: next, status: "confirmed", partySize: 3 },
      { date: next, status: "cancelled", partySize: 2 },
      { date: next, status: "no_show", partySize: 4 },
    ]);
    assert.deepEqual(summary, {
      total: 5, confirmed: 1, completed: 2, cancelled: 1, no_show: 1,
      expectedCovers: 9, completedCovers: 6, cancellationRate: 0.2, noShowRate: 1 / 3,
    });
    assert.deepEqual(daily.map((r) => [r.total, r.cancellationRate, r.noShowRate]), [
      [0, null, null], [2, 0, 0], [3, 1 / 3, 1],
    ]);
  });
});
