// Unit tests for reservation time/slot logic and the booking lock.
// Run with: npm test
// The lock test needs Redis (REDIS_URL, default redis://localhost:6379)
// and is skipped if Redis is not reachable.

import { test, describe, after } from "node:test";
import assert from "node:assert/strict";

import {
  zonedTimeToUtc,
  getDayOfWeek,
  isValidDateString,
  addDays,
  getZonedToday,
} from "../utils/time";
import {
  getSlotTimesForHours,
  isSlotWithinHours,
} from "../services/reservationService";
import redisClient, { connectRedis } from "../config/redis";
import { withRestaurantLock, LockError } from "../utils/redisLock";

const week = (periods: { open: string; close: string }[], closedDays: number[] = []) =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isClosed: closedDays.includes(dayOfWeek),
    periods: closedDays.includes(dayOfWeek) ? [] : periods,
  }));

describe("time zone conversion", () => {
  test("converts New York summer time (UTC-4)", () => {
    assert.equal(
      zonedTimeToUtc("2026-07-04", "18:00", "America/New_York")?.toISOString(),
      "2026-07-04T22:00:00.000Z"
    );
  });

  test("converts New York winter time (UTC-5)", () => {
    assert.equal(
      zonedTimeToUtc("2026-12-07", "19:30", "America/New_York")?.toISOString(),
      "2026-12-08T00:30:00.000Z"
    );
  });

  test("converts other zones", () => {
    assert.equal(
      zonedTimeToUtc("2026-12-07", "19:00", "Asia/Tokyo")?.toISOString(),
      "2026-12-07T10:00:00.000Z"
    );
    assert.equal(
      zonedTimeToUtc("2026-12-07", "19:00", "America/Los_Angeles")?.toISOString(),
      "2026-12-08T03:00:00.000Z"
    );
  });

  test("returns null for a time skipped by daylight saving", () => {
    assert.equal(zonedTimeToUtc("2026-03-08", "02:30", "America/New_York"), null);
  });

  test("resolves the repeated hour when clocks fall back", () => {
    const result = zonedTimeToUtc("2026-11-01", "01:30", "America/New_York");
    assert.ok(result);
    assert.ok(
      ["2026-11-01T05:30:00.000Z", "2026-11-01T06:30:00.000Z"].includes(result!.toISOString())
    );
  });

  test("today's date depends on the restaurant's zone", () => {
    const instant = new Date("2026-12-08T03:00:00Z"); // 10pm in NY, noon in Tokyo
    assert.equal(getZonedToday("America/New_York", instant), "2026-12-07");
    assert.equal(getZonedToday("Asia/Tokyo", instant), "2026-12-08");
  });
});

describe("date helpers", () => {
  test("day of week", () => {
    assert.equal(getDayOfWeek("2026-12-07"), 1); // Monday
    assert.equal(getDayOfWeek("2026-12-13"), 0); // Sunday
  });

  test("rejects impossible dates", () => {
    assert.equal(isValidDateString("2026-02-30"), false);
    assert.equal(isValidDateString("2026-13-01"), false);
    assert.equal(isValidDateString("2026-1-5"), false);
    assert.equal(isValidDateString("2028-02-29"), true);
  });

  test("adds days across month and year boundaries", () => {
    assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  });
});

describe("slot generation", () => {
  test("reservations must finish by closing time", () => {
    const hours = { dayOfWeek: 1, isClosed: false, periods: [{ open: "17:00", close: "22:00" }] };
    const slots = getSlotTimesForHours(hours, 90, 30);
    assert.equal(slots[0], "17:00");
    assert.equal(slots[slots.length - 1], "20:30");
    assert.equal(slots.length, 8);
  });

  test("handles split periods", () => {
    const hours = {
      dayOfWeek: 1,
      isClosed: false,
      periods: [
        { open: "17:00", close: "21:00" },
        { open: "11:30", close: "14:00" },
      ],
    };
    assert.deepEqual(getSlotTimesForHours(hours, 120, 30), [
      "11:30", "12:00", "17:00", "17:30", "18:00", "18:30", "19:00",
    ]);
  });

  test("aligns an off-grid opening time to the next slot", () => {
    const hours = { dayOfWeek: 1, isClosed: false, periods: [{ open: "11:15", close: "13:00" }] };
    assert.deepEqual(getSlotTimesForHours(hours, 60, 30), ["11:30", "12:00"]);
  });

  test("closed days and too-short periods give no slots", () => {
    assert.deepEqual(getSlotTimesForHours({ dayOfWeek: 0, isClosed: true, periods: [] }, 90, 30), []);
    assert.deepEqual(
      getSlotTimesForHours({ dayOfWeek: 1, isClosed: false, periods: [{ open: "12:00", close: "13:00" }] }, 90, 30),
      []
    );
  });

  test("isSlotWithinHours respects the day of week and period end", () => {
    const restaurant = { businessHours: week([{ open: "17:00", close: "22:00" }], [0]) };
    assert.equal(isSlotWithinHours(restaurant, "2026-12-07", "20:30", 90), true);
    assert.equal(isSlotWithinHours(restaurant, "2026-12-07", "21:00", 90), false);
    assert.equal(isSlotWithinHours(restaurant, "2026-12-07", "16:30", 90), false);
    assert.equal(isSlotWithinHours(restaurant, "2026-12-13", "18:00", 90), false); // Sunday closed
  });
});

describe("booking lock (requires Redis)", async () => {
  let redisAvailable = false;

  try {
    await Promise.race([
      connectRedis(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 2000)),
    ]);
    redisAvailable = true;
  } catch {
    redisAvailable = false;
  }

  after(async () => {
    if (redisClient.isOpen) await redisClient.quit();
  });

  // Simulates the booking critical section: read existing bookings, do some
  // async work, then insert if the table is still free. Without the lock,
  // concurrent requests all see an empty table and double-book it.
  const simulateBookings = async (concurrency: number, useLock: boolean) => {
    const booked: number[] = [];
    const restaurantId = `test-${Date.now()}-${Math.random()}`;

    const attempt = async (guest: number) => {
      const criticalSection = async () => {
        const tableFree = booked.length === 0;
        await new Promise((resolve) => setTimeout(resolve, 5)); // DB round trip
        if (!tableFree) throw new Error("taken");
        booked.push(guest);
      };

      return useLock
        ? withRestaurantLock(restaurantId, criticalSection)
        : criticalSection();
    };

    const results = await Promise.allSettled(
      Array.from({ length: concurrency }, (_, i) => attempt(i))
    );

    return {
      booked: booked.length,
      lockTimeouts: results.filter(
        (r) => r.status === "rejected" && r.reason instanceof LockError
      ).length,
    };
  };

  test("without the lock, concurrent requests double-book", { skip: !redisAvailable && "Redis not available" }, async () => {
    const { booked } = await simulateBookings(20, false);
    assert.ok(booked > 1, `expected a race without the lock, got ${booked}`);
  });

  test("with the lock, exactly one of 20 concurrent requests books the table", { skip: !redisAvailable && "Redis not available" }, async () => {
    const { booked, lockTimeouts } = await simulateBookings(20, true);
    assert.equal(booked, 1);
    assert.equal(lockTimeouts, 0);
  });

  test("lock is released after an error so later bookings proceed", { skip: !redisAvailable && "Redis not available" }, async () => {
    const id = `test-release-${Date.now()}`;
    await assert.rejects(withRestaurantLock(id, async () => { throw new Error("boom"); }));
    const value = await withRestaurantLock(id, async () => "ok");
    assert.equal(value, "ok");
  });
});
