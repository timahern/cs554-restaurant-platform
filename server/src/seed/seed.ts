import mongoose from "mongoose";
import connectDB from "../config/db";
import User from "../models/User";
import Restaurant from "../models/Restaurant";
import Table from "../models/Table";
import Reservation from "../models/Reservation";
import { addDays, getZonedToday, zonedTimeToUtc } from "../utils/time";

const seedUsers = [
  {
    email: "customer@example.com",
    password: "password123",
    firstName: "John",
    lastName: "Doe",
    role: "customer" as const,
    phone: "555-0101",
  },
  {
    email: "customer2@example.com",
    password: "password123",
    firstName: "Jane",
    lastName: "Smith",
    role: "customer" as const,
    phone: "555-0102",
  },
  {
    email: "owner@example.com",
    password: "password123",
    firstName: "Mario",
    lastName: "Rossi",
    role: "owner" as const,
    phone: "555-0201",
  },
  {
    email: "owner2@example.com",
    password: "password123",
    firstName: "Sofia",
    lastName: "Chen",
    role: "owner" as const,
    phone: "555-0202",
  },
];

interface SeedTableConfiguration {
  capacity: number;
  quantity: number;
}

interface SeedRestaurant {
  ownerEmail: string;
  name: string;
  description: string;
  cuisine: string[];
  priceRange: number;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  email: string;
  reservationDuration: number;
  isActive: boolean;
  periods: {
    open: string;
    close: string;
  }[];
  closedDays: number[];
  configurations: SeedTableConfiguration[];
}

const seedRestaurants: SeedRestaurant[] = [
  {
    ownerEmail: "owner@example.com",
    name: "Mario's Italian Bistro",
    description:
      "A cozy Italian restaurant serving handmade pasta, traditional pizza, and classic Italian dishes.",
    cuisine: ["Italian", "Pizza"],
    priceRange: 3,
    street: "100 Washington Street",
    city: "Hoboken",
    state: "NJ",
    zipCode: "07030",
    phone: "201-555-0101",
    email: "mario@example.com",
    reservationDuration: 90,
    isActive: true,
    periods: [
      { open: "11:00", close: "22:00" },
    ],
    closedDays: [],
    configurations: [
      { capacity: 2, quantity: 4 },
      { capacity: 4, quantity: 6 },
      { capacity: 6, quantity: 2 },
    ],
  },
  {
    ownerEmail: "owner@example.com",
    name: "Hudson Steakhouse",
    description:
      "An upscale steakhouse featuring premium cuts, seasonal sides, and an elegant dining atmosphere.",
    cuisine: ["American", "Steakhouse"],
    priceRange: 4,
    street: "200 River Street",
    city: "Hoboken",
    state: "NJ",
    zipCode: "07030",
    phone: "201-555-0102",
    email: "hudson@example.com",
    reservationDuration: 120,
    isActive: true,
    periods: [
      { open: "17:00", close: "23:00" },
    ],
    closedDays: [1],
    configurations: [
      { capacity: 2, quantity: 4 },
      { capacity: 4, quantity: 6 },
      { capacity: 6, quantity: 3 },
      { capacity: 8, quantity: 2 },
    ],
  },
  {
    ownerEmail: "owner@example.com",
    name: "Morning Brew Cafe",
    description:
      "A neighborhood cafe offering specialty coffee, breakfast, pastries, and light brunch dishes.",
    cuisine: ["Cafe", "Breakfast"],
    priceRange: 1,
    street: "300 Washington Street",
    city: "Hoboken",
    state: "NJ",
    zipCode: "07030",
    phone: "201-555-0103",
    email: "morningbrew@example.com",
    reservationDuration: 60,
    isActive: false,
    periods: [
      { open: "08:00", close: "16:00" },
    ],
    closedDays: [0],
    configurations: [
      { capacity: 2, quantity: 6 },
      { capacity: 4, quantity: 4 },
    ],
  },
  {
    ownerEmail: "owner2@example.com",
    name: "Seoul Kitchen",
    description:
      "A casual Korean restaurant serving authentic Korean barbecue, bibimbap, and traditional comfort food.",
    cuisine: ["Korean", "BBQ"],
    priceRange: 2,
    street: "100 Newark Avenue",
    city: "Jersey City",
    state: "NJ",
    zipCode: "07302",
    phone: "201-555-0201",
    email: "seoul@example.com",
    reservationDuration: 90,
    isActive: true,
    periods: [
      { open: "11:30", close: "15:00" },
      { open: "17:00", close: "22:00" },
    ],
    closedDays: [2],
    configurations: [
      { capacity: 2, quantity: 4 },
      { capacity: 4, quantity: 8 },
      { capacity: 6, quantity: 4 },
    ],
  },
  {
    ownerEmail: "owner2@example.com",
    name: "Sakura Dining",
    description:
      "A modern Japanese restaurant featuring sushi, sashimi, ramen, and seasonal Japanese specialties.",
    cuisine: ["Japanese", "Sushi"],
    priceRange: 3,
    street: "200 Grove Street",
    city: "Jersey City",
    state: "NJ",
    zipCode: "07302",
    phone: "201-555-0202",
    email: "sakura@example.com",
    reservationDuration: 90,
    isActive: true,
    periods: [
      { open: "12:00", close: "15:00" },
      { open: "17:30", close: "22:30" },
    ],
    closedDays: [1],
    configurations: [
      { capacity: 2, quantity: 6 },
      { capacity: 4, quantity: 5 },
      { capacity: 6, quantity: 2 },
    ],
  },
  {
    ownerEmail: "owner2@example.com",
    name: "Golden Dragon",
    description:
      "A family-friendly Chinese restaurant offering dim sum, traditional regional dishes, and shared dining.",
    cuisine: ["Chinese", "Dim Sum"],
    priceRange: 2,
    street: "300 Montgomery Street",
    city: "Jersey City",
    state: "NJ",
    zipCode: "07302",
    phone: "201-555-0203",
    email: "dragon@example.com",
    reservationDuration: 90,
    isActive: true,
    periods: [
      { open: "10:30", close: "21:30" },
    ],
    closedDays: [],
    configurations: [
      { capacity: 2, quantity: 4 },
      { capacity: 4, quantity: 6 },
      { capacity: 6, quantity: 4 },
      { capacity: 8, quantity: 3 },
    ],
  },
];

async function seedDemo() {
  const name = "Harbor Grill";
  const email = "harborgrill@example.com";
  const timezone = "America/New_York";
  const [owner, a, b] = await Promise.all([
    User.findOne({ email: "owner@example.com", role: "owner" }),
    User.findOne({ email: "customer@example.com", role: "customer" }),
    User.findOne({ email: "customer2@example.com", role: "customer" }),
  ]);
  if (!owner || !a || !b) throw new Error("Run npm run seed first.");

  const matches = await Restaurant.find({ $or: [{ name }, { email }] });
  const existing = matches[0];
  if (matches.length > 1 || (existing && (existing.name !== name ||
      existing.email !== email || !existing.ownerId.equals(owner.id)))) {
    throw new Error("A restaurant already uses the demo name or email. No changes made.");
  }

  const restaurant = existing || new Restaurant({
    ownerId: owner._id, name, email, timezone,
    description: "Classic American grill with seasonal sides.",
    cuisine: ["American"], priceRange: 2, isActive: true,
    phone: "201-555-0301",
    address: { street: "50 Main Street", city: "Demo City", state: "NJ", zipCode: "07030" },
    reservationDuration: 90,
    businessHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek, isClosed: false, periods: [{ open: "11:00", close: "22:00" }],
    })),
  });
  const restaurantId = restaurant._id;
  const tables = existing
    ? await Table.find({ restaurantId, tableNumber: { $in: ["T001", "T002"] } }).sort("tableNumber")
    : [2, 4].map((capacity, i) => new Table({ restaurantId, tableNumber: `T00${i + 1}`, capacity }));

  if (tables.length !== 2 || tables[0].capacity !== 2 || tables[1].capacity !== 4 ||
      tables.some((table) => !table.isActive) || !restaurant.isActive || restaurant.timezone !== timezone) {
    throw new Error("Demo restaurant or tables changed. Existing data preserved.");
  }

  const previous = existing ? await Reservation.find({ restaurantId }).sort("startTime") : [];
  const lastDay = existing
    ? previous.find((r) => r.status === "no_show" && r.userId.equals(a.id) && r.time === "18:00")?.date
    : addDays(getZonedToday(timezone), -1);
  if (!lastDay) throw new Error("Incomplete demo history. Existing data preserved.");
  const dayBefore = addDays(lastDay, -1);
  const seats = [
    [dayBefore, "18:00", a, tables[0], 2, "completed"],
    [dayBefore, "19:30", b, tables[1], 4, "completed"],
    [lastDay, "12:00", a, tables[1], 3, "confirmed"],
    [lastDay, "14:00", b, tables[0], 2, "cancelled"],
    [lastDay, "18:00", a, tables[1], 4, "no_show"],
  ] as const;
  const rows = seats.map(([date, time, user, table, partySize, status]) => {
    const startTime = zonedTimeToUtc(date, time, timezone);
    if (!startTime || !Number.isFinite(startTime.getTime())) throw new Error("Invalid demo time.");
    return {
      restaurantId, date, time, userId: user.id, tableId: table.id, partySize, status,
      startTime, endTime: new Date(startTime.getTime() + 90 * 60000), durationMinutes: 90,
      ...(status === "cancelled" && {
        cancelledBy: "customer", cancelledAt: new Date(startTime.getTime() - 3600000),
        cancellationReason: "Change of plans",
      }),
    };
  });

  if (existing) {
    for (const row of rows) {
      const found = previous.filter((r) => r.date === row.date && r.time === row.time &&
        r.userId.equals(row.userId) && r.tableId.equals(row.tableId) &&
        r.status === row.status && r.partySize === row.partySize &&
        r.durationMinutes === row.durationMinutes && +r.startTime === +row.startTime &&
        +r.endTime === +row.endTime);
      if (found.length !== 1) throw new Error("Demo history changed. Existing data preserved.");
    }
    console.log("Reused five demo reservations.");
  } else {
    const conflict = await Reservation.exists({
      status: "confirmed",
      $or: rows.map(({ userId, startTime, endTime }) => ({
        userId, startTime: { $lt: endTime }, endTime: { $gt: startTime },
      })),
    });
    if (conflict) throw new Error("A customer has a conflicting reservation. No changes made.");
    await restaurant.save();
    await Table.insertMany(tables);
    await Reservation.insertMany(rows);
    console.log("Created five demo reservations.");
  }
  console.log(`${name} (${restaurantId}): ${addDays(lastDay, -2)} to ${lastDay}`);
}

async function seed() {
  try {
    await connectDB();

    if (process.argv.includes("--demo")) {
      await seedDemo();
      return;
    }

    // Ensure unique indexes are initialized.
    await Promise.all([
      User.init(),
      Restaurant.init(),
      Table.init(),
    ]);

    // Seed users without deleting existing accounts.
    console.log("\nSeeding users...");

    for (const userData of seedUsers) {
      const existingUser = await User.findOne({
        email: userData.email,
      });

      if (existingUser) {
        if (existingUser.role !== userData.role) {
          throw new Error(
            `Unexpected role for ${userData.email}`
          );
        }

        console.log(
          `Skipped existing user: ${userData.email}`
        );

        continue;
      }

      const user = new User(userData);

      await user.save();

      console.log(
        `Created user: ${userData.email} (${userData.role})`
      );
    }

    // Seed restaurants and tables.
    console.log("\nSeeding restaurants and tables...");

    for (const data of seedRestaurants) {
      const owner = await User.findOne({
        email: data.ownerEmail,
        role: "owner",
      });

      if (!owner) {
        throw new Error(
          `Owner not found: ${data.ownerEmail}`
        );
      }

      const existingRestaurant =
        await Restaurant.findOne({
          ownerId: owner._id,
          name: data.name,
        });

      if (existingRestaurant) {
        console.log(
          `Skipped existing restaurant: ${data.name}`
        );

        continue;
      }

      const businessHours = Array.from(
        { length: 7 },
        (_, dayOfWeek) => ({
          dayOfWeek,
          isClosed:
            data.closedDays.includes(dayOfWeek),
          periods:
            data.closedDays.includes(dayOfWeek)
              ? []
              : data.periods.map((period) => ({
                  ...period,
                })),
        })
      );

      const restaurant = new Restaurant({
        ownerId: owner._id,
        name: data.name,
        description: data.description,
        cuisine: data.cuisine,
        priceRange: data.priceRange,
        address: {
          street: data.street,
          city: data.city,
          state: data.state,
          zipCode: data.zipCode,
          country: "United States",
        },
        phone: data.phone,
        email: data.email,
        images: [],
        businessHours,
        reservationDuration:
          data.reservationDuration,
        slotInterval: 30,
        timezone: "America/New_York",
        isActive: false,
      });

      await restaurant.save();

      try {
        let tableIndex = 1;

        const tables = [];

        for (const configuration of data.configurations) {
          for (
            let i = 0;
            i < configuration.quantity;
            i++
          ) {
            tables.push({
              restaurantId: restaurant._id,
              tableNumber: `T${String(
                tableIndex++
              ).padStart(3, "0")}`,
              capacity: configuration.capacity,
              isActive: true,
            });
          }
        }

        await Table.insertMany(tables, {
          ordered: true,
        });

        restaurant.isActive = data.isActive;

        await restaurant.save();

        const totalCapacity = tables.reduce(
          (sum, table) => sum + table.capacity,
          0
        );

        console.log(
          `Created restaurant: ${data.name}`
        );

        console.log(
          `  Tables: ${tables.length}`
        );

        console.log(
          `  Total capacity: ${totalCapacity}`
        );

        console.log(
          `  Status: ${
            data.isActive ? "Active" : "Inactive"
          }`
        );
      } catch (error) {
        // Roll back only the newly created restaurant.
        await Table.deleteMany({
          restaurantId: restaurant._id,
        });

        await Restaurant.deleteOne({
          _id: restaurant._id,
        });

        throw error;
      }
    }

    console.log("\nSeed data created successfully!");

    console.log("\nTest accounts:");

    console.log(
      "  Customer: customer@example.com / password123"
    );

    console.log(
      "  Customer: customer2@example.com / password123"
    );

    console.log(
      "  Owner:    owner@example.com / password123"
    );

    console.log(
      "  Owner:    owner2@example.com / password123"
    );

    console.log(
      "\nExisting accounts and passwords were preserved."
    );
  } catch (error) {
    console.error("Seed error:", error);

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
