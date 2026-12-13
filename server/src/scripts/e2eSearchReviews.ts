import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import connectDB from "../config/db";
import Reservation, { ReservationStatus } from "../models/Reservation";
import Restaurant from "../models/Restaurant";
import Review from "../models/Review";
import Table from "../models/Table";
import User from "../models/User";
import { findRestaurantIds, refreshRestaurants, removeDocument } from "../services/restaurantIndex";
import { parseSearch } from "../services/restaurantSearch";
import type { RatingSummary } from "../services/ratings";
import { addDays, getZonedToday, zonedTimeToUtc } from "../utils/time";

const api = "http://localhost:3001/api";
const city = `TestCity${Date.now()}`;
const timezone = "America/New_York";
const today = getZonedToday(timezone);
const date = addDays(today, -2);
const users: string[] = [];
const restaurants: string[] = [];
const tables: string[] = [];
const reservations: string[] = [];

interface Account {
  user: { _id: string };
  token: string;
}

interface PublicReview {
  _id: string;
  rating: number;
  comment: string;
  authorName: string;
}

interface Reviews {
  reviews: PublicReview[];
  summary: RatingSummary;
  total: number;
  myReview: PublicReview | null;
  canCreate: boolean;
}

interface Results {
  restaurants: (RatingSummary & { _id: string; name: string })[];
  total: number;
}

interface Report {
  summary: { completedCovers: number; confirmed: number; total: number };
  daily: Record<string, number | string | null>[];
  ratingAllTime: RatingSummary;
}

async function call(method: string, path: string, account?: Account, body?: unknown) {
  return fetch(api + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(account && { Authorization: `Bearer ${account.token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
}

async function expect<T = unknown>(
  status: number, method: string, path: string, account?: Account, body?: unknown
): Promise<T> {
  const response = await call(method, path, account, body);
  const text = await response.text();
  assert.equal(response.status, status, `${method} ${path} expected ${status}, got ${response.status}: ${text}`);
  return JSON.parse(text);
}

async function register(firstName: string, role = "customer") {
  const account = await expect<Account>(201, "POST", "/auth/register", undefined, {
    email: `${firstName}-${city}@example.com`, password: "password123", firstName, lastName: "Test", role,
  });
  users.push(account.user._id);
  return account;
}

async function createRestaurant(owner: Account, name: string) {
  const result = await expect<{ restaurant: { _id: string; isActive: boolean }; tables: { _id: string }[] }>(
    201, "POST", "/restaurants", owner, {
      name, timezone, cuisine: ["American"], priceRange: 2,
      address: { street: "1 Test St", city, state: "NJ", zipCode: "07030" },
      phone: "201-555-0100",
      businessHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek, isClosed: false, periods: [{ open: "11:00", close: "22:00" }],
      })),
      configurations: [{ capacity: 4, quantity: 1 }],
    }
  );
  const id = result.restaurant._id;
  restaurants.push(id);
  const tableId = result.tables[0]._id;
  tables.push(tableId);
  assert.equal(result.restaurant.isActive, false);
  return { id, tableId, path: `/restaurants/${id}` };
}

async function visit(
  store: { id: string; tableId: string }, account: Account, status: ReservationStatus,
  time: string, day = date
) {
  const startTime = zonedTimeToUtc(day, time, timezone);
  assert.ok(startTime);
  const reservation = await Reservation.create({
    userId: account.user._id, restaurantId: store.id, tableId: store.tableId,
    partySize: 2, date: day, time, status, startTime,
    endTime: new Date(+startTime + 90 * 60000), durationMinutes: 90,
  });
  reservations.push(reservation.id);
  return reservation;
}

const search = (extra = "") => expect<Results>(200, "GET", `/restaurants/search?city=${city}${extra}`);

async function waitForSearch(names: string[], filters = "") {
  const deadline = Date.now() + 10000;
  do {
    const result = await search(filters);
    if (result.restaurants.map((r) => r.name).join() === names.join()) return;
    await delay(200);
  } while (Date.now() < deadline);
  assert.fail(`Search did not converge to ${names.join()}`);
}

function checkFields(review: PublicReview) {
  assert.deepEqual(Object.keys(review).sort(), ["_id", "authorName", "comment", "createdAt", "rating", "updatedAt"]);
}

async function run() {
  const owner = await register("Owner", "owner");
  const other = await register("Other", "owner");
  const a = await register("Alpha");
  const b = await register("Beta");
  const c = await register("Gamma");
  const first = await createRestaurant(owner, "First");
  const second = await createRestaurant(owner, "Second");
  const reviews = second.path + "/reviews";
  const analytics = second.path + "/analytics";
  const report = () => expect<Report>(200, "GET", `${analytics}?from=${date}&to=${date}`, owner);
  const five = { rating: 5, comment: "  <b>Great</b>  " };
  const four = { rating: 4, comment: "Good" };
  const three = { rating: 3, comment: "Updated" };

  assert.equal((await search()).total, 0);
  await expect(404, "GET", second.path);
  await expect(404, "GET", reviews);
  await expect(404, "POST", reviews, a, five);
  await expect(404, "POST", "/restaurants/000000000000000000000000/reviews", a, five);
  await expect(400, "GET", "/restaurants/bad/reviews");
  await expect(400, "GET", "/restaurants/search?city=a&city=b");
  await expect(400, "GET", "/restaurants/search?minRating=3.25");
  await expect(400, "GET", "/restaurants/search?priceRange=9");
  for (const store of [first, second]) {
    await expect(200, "PATCH", store.path + "/status", owner, { isActive: true });
  }
  await waitForSearch(["First", "Second"]);
  await expect(200, "PUT", second.path, owner, { name: "Renamed" });
  await waitForSearch(["Renamed"], "&q=renamed");
  assert.equal((await search("&q=second")).total, 0);
  assert.equal((await search("&page=2&limit=1")).restaurants[0]._id, second.id);
  assert.deepEqual(await findRestaurantIds(parseSearch({ city })!.query, 1), [first.id, second.id]);
  const upcoming = await visit(first, c, "confirmed", "12:00", addDays(today, 2));
  await expect(409, "PATCH", first.path + "/status", owner, { isActive: false });
  await refreshRestaurants();
  assert.equal((await search()).total, 2);
  await expect(200, "PATCH", `/reservations/${upcoming.id}/cancel`, c, {});
  console.log("Activation, rename, search_after, pagination and booking conflicts passed.");

  await expect(401, "POST", reviews, undefined, five);
  await expect(400, "GET", reviews + "?page=1&page=2");
  await expect(403, "POST", reviews, owner, five);
  await expect(403, "POST", reviews, c, five);
  const ineligible = await visit(second, c, "confirmed", "12:00", addDays(date, -1));
  for (const status of ["confirmed", "cancelled", "no_show"] as const) {
    ineligible.status = status;
    await ineligible.save();
    await expect(403, "POST", reviews, c, five);
  }
  await visit(first, c, "completed", "15:00");
  await expect(403, "POST", reviews, c, five);
  const completed = await visit(second, a, "completed", "17:00");
  await visit(second, b, "completed", "19:30");
  for (const rating of [0, 6, 3.5, "5", true, null]) {
    await expect(400, "POST", reviews, a, { ...five, rating });
  }
  for (const comment of ["  ", "x".repeat(501), 5, ["text"]]) {
    await expect(400, "POST", reviews, a, { ...five, comment });
  }
  await expect(400, "POST", reviews, a, { ...five, userId: b.user._id });
  await expect(400, "GET", reviews + "?limit=21");
  await expect(400, "PUT", reviews + "/bad", a, five);
  const eligible = await expect<Reviews>(200, "GET", reviews, a);
  assert.ok(eligible.canCreate);
  assert.deepEqual(eligible.summary, { averageRating: null, reviewCount: 0 });

  const posts = await Promise.all([call("POST", reviews, a, five), call("POST", reviews, a, five)]);
  assert.deepEqual(posts.map((r) => r.status).sort(), [201, 409]);
  const saved = await posts.find((r) => r.status === 201)!.json() as { review: PublicReview };
  checkFields(saved.review);
  assert.equal(saved.review.comment, "<b>Great</b>");
  assert.equal(saved.review.authorName, "Alpha");
  assert.equal(await Review.countDocuments({ restaurantId: second.id }), 1);
  const alpha = reviews + "/" + saved.review._id;
  const beta = await expect<{ review: PublicReview }>(201, "POST", reviews, b, four);
  for (const method of ["PUT", "DELETE"]) {
    await expect(404, method, alpha, b, three);
    await expect(404, method, first.path + "/reviews/" + saved.review._id, a, three);
  }
  for (const viewer of [undefined, owner]) {
    const page = await expect<Reviews>(200, "GET", reviews, viewer);
    assert.equal(page.myReview, null);
    assert.equal(page.canCreate, false);
    page.reviews.forEach(checkFields);
  }
  const response = await call("GET", reviews + "?limit=1", a);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const page = await response.json() as Reviews;
  assert.equal(page.total, 2);
  assert.equal(page.reviews[0]._id, beta.review._id);
  assert.deepEqual(page.myReview, saved.review);
  assert.equal(page.canCreate, false);
  assert.deepEqual(page.summary, { averageRating: 4.5, reviewCount: 2 });
  console.log("Eligibility, validation, concurrent 201/409, privacy and ownership passed.");

  await expect(401, "GET", analytics);
  await expect(403, "GET", analytics, a);
  await expect(404, "GET", analytics, other);
  for (const query of ["from=2026-01-01", "from=2026-02-29&to=2026-03-01",
    "from=2026-01-02&to=2026-01-01", "from=2026-01-01&to=2026-04-01"]) {
    await expect(400, "GET", analytics + "?" + query, owner);
  }
  assert.equal((await expect<Report>(200, "GET", analytics, owner)).daily.length, 7);
  const before = await report();
  const day = await expect<{ summary: Record<string, number> }>(
    200, "GET", second.path + "/reservations?date=" + date, owner
  );
  for (const [key, value] of Object.entries(day.summary)) assert.equal(before.daily[0][key], value);
  assert.equal(before.summary.completedCovers, 4);
  assert.deepEqual(before.ratingAllTime, page.summary);
  const threshold = "&minRating=4.5&limit=1&page=1";
  const matching = await search(threshold);
  assert.equal(matching.total, 1);
  assert.equal(matching.restaurants[0]._id, second.id);
  assert.equal(matching.restaurants[0].averageRating, 4.5);

  await expect(200, "PATCH", `/reservations/${completed.id}/status`, owner, { status: "confirmed" });
  const undone = await report();
  assert.equal(undone.summary.confirmed, 1);
  assert.equal(undone.summary.completedCovers, 2);
  assert.deepEqual(undone.ratingAllTime, page.summary);
  await expect(400, "PUT", alpha, a, { rating: 3 });
  const updated = await expect<{ review: PublicReview }>(200, "PUT", alpha, a, three);
  checkFields(updated.review);
  assert.equal((await search(threshold)).total, 0);
  assert.equal((await search("&sort=rating")).restaurants[0].averageRating, 3.5);
  const changed = await expect<Reviews>(200, "GET", reviews + "?page=2&limit=1", a);
  assert.deepEqual(changed.summary, { averageRating: 3.5, reviewCount: 2 });
  assert.deepEqual((await report()).ratingAllTime, changed.summary);

  await expect(200, "DELETE", alpha, a);
  await expect(403, "POST", reviews, a, five);
  assert.deepEqual((await report()).ratingAllTime, { averageRating: 4, reviewCount: 1 });
  await expect(200, "DELETE", reviews + "/" + beta.review._id, b);
  const empty = await expect<Reviews>(200, "GET", reviews, b);
  assert.deepEqual(empty.summary, { averageRating: null, reviewCount: 0 });
  assert.ok(empty.canCreate);
  assert.equal((await search("&minRating=1")).total, 0);
  await expect(200, "PATCH", second.path + "/status", owner, { isActive: false });
  await waitForSearch(["First"]);
  await refreshRestaurants();
  assert.deepEqual(await findRestaurantIds(parseSearch({ city })!.query), [first.id]);
  assert.equal((await report()).summary.total, 2);
  console.log("Analytics, Undo, ratings 4.5 -> 3.5 -> 4 -> null, deletion and deactivation passed.");
}

async function cleanup() {
  const results = await Promise.allSettled([
    ...restaurants.map((id) => removeDocument(id)),
    Review.deleteMany({ restaurantId: { $in: restaurants }, userId: { $in: users } }),
    Reservation.deleteMany({ _id: { $in: reservations } }),
    Table.deleteMany({ _id: { $in: tables } }),
    Restaurant.deleteMany({ _id: { $in: restaurants } }),
    User.deleteMany({ _id: { $in: users } }),
  ]);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Cleanup failed:", result.reason);
      process.exitCode = 1;
    }
  }
  await refreshRestaurants();
}

connectDB()
  .then(async () => {
    try {
      await run();
    } finally {
      await cleanup();
    }
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
