// End-to-end check of the reservation API against a running server.
//
//   docker compose up -d --build
//   docker compose exec server npm run seed
//   docker compose exec server npm run test:e2e
//
// It registers throwaway customers, makes real bookings (including a burst
// of simultaneous bookings for the same slot), then cancels everything it
// created. Safe to run repeatedly on a dev database.

const API = process.env.API_URL || "http://localhost:3001/api";

let passed = 0;
let failed = 0;

const check = (condition: unknown, label: string, detail?: unknown) => {
  if (condition) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    console.log(`  ✗ ${label}`, detail ?? "");
  }
};

interface ApiResult {
  status: number;
  body: any;
}

const call = async (
  method: string,
  path: string,
  token?: string,
  body?: unknown
): Promise<ApiResult> => {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  let parsed: any = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // leave as text
  }
  return { status: response.status, body: parsed };
};

const login = async (email: string, password = "password123") => {
  const result = await call("POST", "/auth/login", undefined, { email, password });
  if (result.status !== 200) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(result.body)}`);
  }
  return result.body.token as string;
};

const registerCustomer = async (index: number) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const result = await call("POST", "/auth/register", undefined, {
    email: `e2e-${stamp}-${index}@example.com`,
    password: "password123",
    firstName: "Test",
    lastName: `Guest${index}`,
    role: "customer",
  });
  if (result.status !== 201 && result.status !== 200) {
    throw new Error(`Register failed: ${JSON.stringify(result.body)}`);
  }
  return result.body.token as string;
};

const localToday = () => new Date().toISOString().slice(0, 10);

const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

async function main() {
  const created: { id: string; token: string }[] = [];

  try {
    console.log(`Testing against ${API}\n`);

    const ownerToken = await login("owner@example.com");
    const customerToken = await login("customer@example.com");

    // ---------------------------------------------------------------
    console.log("Setup");
    const mine = await call("GET", "/restaurants/mine", ownerToken);
    const restaurant = mine.body.restaurants?.find((r: any) => r.isActive);
    check(restaurant, "owner has an active seeded restaurant");
    if (!restaurant) throw new Error("Run the seed script first");
    console.log(`    using "${restaurant.name}" (${restaurant.timezone})`);

    const tables = (await call("GET", `/restaurants/${restaurant._id}/tables`, ownerToken)).body.tables;
    const maxCapacity = Math.max(...tables.filter((t: any) => t.isActive).map((t: any) => t.capacity));
    const largeTables = tables.filter((t: any) => t.isActive && t.capacity === maxCapacity).length;
    const hasSmallTables = tables.some(
      (t: any) => t.isActive && t.capacity >= 2 && t.capacity < maxCapacity
    );

    // Find a date with a free slot a few days out (avoids "too soon" edge cases)
    let date = "";
    let slotTime = "";
    for (let offset = 2; offset < 30 && !slotTime; offset++) {
      const candidate = addDays(localToday(), offset);
      const result = await call(
        "GET",
        `/restaurants/${restaurant._id}/availability?date=${candidate}&partySize=${maxCapacity}`
      );
      const free = result.body.availability?.slots?.find(
        (s: any) => s.availableTables === largeTables
      );
      if (free) {
        date = candidate;
        slotTime = free.time;
      }
    }
    check(slotTime, `found a fully free slot for a party of ${maxCapacity}`, { date, slotTime });
    if (!slotTime) throw new Error("No free slot found");
    console.log(`    ${date} ${slotTime}, ${largeTables} table(s) seat ${maxCapacity}\n`);

    // ---------------------------------------------------------------
    console.log("Validation");
    const past = await call("POST", "/reservations", customerToken, {
      restaurantId: restaurant._id, date: "2020-01-01", time: slotTime, partySize: 2,
    });
    check(past.status === 400, "rejects a date in the past", past.body);

    const offGrid = await call("POST", "/reservations", customerToken, {
      restaurantId: restaurant._id, date, time: slotTime.replace(/:\d\d$/, ":15"), partySize: 2,
    });
    check(offGrid.status === 400, "rejects a time off the 30-minute grid", offGrid.body);

    const tooBig = await call("POST", "/reservations", customerToken, {
      restaurantId: restaurant._id, date, time: slotTime, partySize: maxCapacity + 1,
    });
    check(tooBig.status === 400, "rejects a party larger than any table", tooBig.body);

    const ownerBooking = await call("POST", "/reservations", ownerToken, {
      restaurantId: restaurant._id, date, time: slotTime, partySize: 2,
    });
    check(ownerBooking.status === 403, "owners cannot book as customers", ownerBooking.body);

    const anon = await call("POST", "/reservations", undefined, {
      restaurantId: restaurant._id, date, time: slotTime, partySize: 2,
    });
    check(anon.status === 401, "requires sign-in to book", anon.body);
    console.log();

    // ---------------------------------------------------------------
    console.log("Double-booking prevention");
    const attempts = largeTables + 5;
    const guestTokens = await Promise.all(
      Array.from({ length: attempts }, (_, i) => registerCustomer(i))
    );

    const burst = await Promise.all(
      guestTokens.map((token) =>
        call("POST", "/reservations", token, {
          restaurantId: restaurant._id, date, time: slotTime, partySize: maxCapacity,
        }).then((result) => ({ result, token }))
      )
    );

    const successes = burst.filter((b) => b.result.status === 201);
    successes.forEach((b) => created.push({ id: b.result.body.reservation._id, token: b.token }));

    check(
      successes.length === largeTables,
      `${attempts} simultaneous requests → exactly ${largeTables} booked`,
      burst.map((b) => b.result.status)
    );
    check(
      burst.every((b) => [201, 409].includes(b.result.status)),
      "the rest are rejected with 409",
      burst.map((b) => b.result.status)
    );

    const assignedTables = successes.map((b) => b.result.body.reservation.tableId);
    check(
      new Set(assignedTables).size === assignedTables.length,
      "every booking got a different table"
    );

    const afterBurst = await call(
      "GET",
      `/restaurants/${restaurant._id}/availability?date=${date}&partySize=${maxCapacity}`
    );
    const slotAfter = afterBurst.body.availability.slots.find((s: any) => s.time === slotTime);
    check(slotAfter && !slotAfter.available, "availability now shows the slot as full", slotAfter);
    console.log();

    // ---------------------------------------------------------------
    console.log("Booking lifecycle");
    // With smaller tables, book the same (now full for large parties) slot
    // to exercise best-fit; otherwise use the following day.
    const lifecycleDate = hasSmallTables ? date : addDays(date, 7);
    const book = await call("POST", "/reservations", customerToken, {
      restaurantId: restaurant._id, date: lifecycleDate, time: slotTime, partySize: 2,
      specialRequests: "Window seat please",
    });
    check(book.status === 201, "books a party of 2", book.body);
    const reservation = book.body.reservation;
    if (reservation) created.push({ id: reservation._id, token: customerToken });

    if (reservation) {
      check(reservation.table?.capacity >= 2, "a table was assigned", reservation.table);
      if (hasSmallTables) {
        check(
          reservation.table?.capacity < maxCapacity,
          "best fit: a small party is not put on a large table",
          reservation.table
        );
      }

      const overlap = await call("POST", "/reservations", customerToken, {
        restaurantId: restaurant._id, date: lifecycleDate, time: slotTime, partySize: 2,
      });
      check(overlap.status === 409, "the same guest cannot hold two overlapping bookings", overlap.body);

      const list = await call("GET", "/reservations/mine?scope=upcoming", customerToken);
      check(
        list.body.reservations?.some((r: any) => r._id === reservation._id),
        "appears in My Reservations"
      );

      const other = await call("GET", `/reservations/${reservation._id}`, guestTokens[0]);
      check(other.status === 404, "other customers cannot see it", other.status);

      const nextDay = addDays(lifecycleDate, 1);
      const nextDayAvailability = await call(
        "GET",
        `/restaurants/${restaurant._id}/availability?date=${nextDay}&partySize=4`
      );
      const newSlot = nextDayAvailability.body.availability?.slots?.find((s: any) => s.available);

      if (newSlot) {
        const modified = await call("PUT", `/reservations/${reservation._id}`, customerToken, {
          date: nextDay, time: newSlot.time, partySize: 4,
        });
        check(modified.status === 200, "modifies date, time and party size", modified.body);
        check(
          modified.body.reservation?.date === nextDay && modified.body.reservation?.partySize === 4,
          "modification saved"
        );
      }

      const ownerDay = await call(
        "GET",
        `/restaurants/${restaurant._id}/reservations?date=${date}`,
        ownerToken
      );
      check(ownerDay.status === 200, "owner can list the day's reservations");
      check(
        ownerDay.body.reservations?.every((r: any) => r.guest?.firstName),
        "owner view includes guest details"
      );

      // Part 2 integration: a booked table cannot be deactivated
      const bookedTableId = successes[0]?.result.body.reservation.tableId;
      if (bookedTableId) {
        const deactivate = await call(
          "PATCH",
          `/restaurants/${restaurant._id}/tables/${bookedTableId}/status`,
          ownerToken,
          { isActive: false }
        );
        check(deactivate.status === 409, "cannot deactivate a table with upcoming bookings", deactivate.body);

        const shrink = await call(
          "PUT",
          `/restaurants/${restaurant._id}/tables/${bookedTableId}`,
          ownerToken,
          { capacity: 1 }
        );
        check(shrink.status === 409, "cannot shrink a table below a booked party", shrink.body);
      }

      const early = await call("PATCH", `/reservations/${reservation._id}/status`, ownerToken, {
        status: "no_show",
      });
      check(early.status === 409, "cannot mark a future reservation as no-show", early.body);

      const cancel = await call("PATCH", `/reservations/${reservation._id}/cancel`, customerToken, {});
      check(
        cancel.status === 200 && cancel.body.reservation?.status === "cancelled",
        "guest cancels",
        cancel.body
      );

      const again = await call("PATCH", `/reservations/${reservation._id}/cancel`, customerToken, {});
      check(again.status === 409, "cannot cancel twice", again.body);
    }
    console.log();
  } finally {
    // Clean up everything this run booked
    for (const { id, token } of created) {
      await call("PATCH", `/reservations/${id}/cancel`, token, { reason: "e2e cleanup" });
    }
  }

  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("\nE2E run aborted:", error.message);
  process.exit(1);
});
